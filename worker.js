// 鲜知 FreshSense · 拍照识别代理（Cloudflare Worker）
// 作用：前端只把图片 POST 到本 Worker；API Key/Secret 存在 Worker 环境变量，不暴露在网页里。
//
// 部署步骤见 DEPLOY_WORKER.md。环境变量：
//   BAIDU_API_KEY    = 百度智能云应用的 API Key
//   BAIDU_SECRET_KEY = 百度智能云应用的 Secret Key

const TOKEN_URL = 'https://aip.baidubce.com/oauth/2.0/token';
const RECOGNIZE_URL = 'https://aip.baidubce.com/rest/2.0/image-classify/v2/advanced_general';

let cachedToken = null;
let tokenExpiresAt = 0;

async function getAccessToken(env) {
  const now = Date.now();
  if (cachedToken && now < tokenExpiresAt) return cachedToken;
  const url = `${TOKEN_URL}?grant_type=client_credentials&client_id=${encodeURIComponent(env.BAIDU_API_KEY)}&client_secret=${encodeURIComponent(env.BAIDU_SECRET_KEY)}`;
  const res = await fetch(url, { method: 'POST' });
  const data = await res.json();
  if (!data.access_token) throw new Error('获取百度令牌失败：' + (data.error_msg || data.error || '未知错误'));
  cachedToken = data.access_token;
  tokenExpiresAt = now + Math.max(60, (data.expires_in || 2592000) - 300) * 1000;
  return cachedToken;
}

function bytesToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };
    if (request.method === 'OPTIONS') return new Response('', { status: 204, headers: cors });
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'method not allowed' }), { status: 405, headers: cors });
    }
    try {
      if (!env.BAIDU_API_KEY || !env.BAIDU_SECRET_KEY) {
        return new Response(JSON.stringify({ error: 'Worker 未配置 BAIDU_API_KEY / BAIDU_SECRET_KEY' }), { status: 500, headers: cors });
      }
      const form = await request.formData();
      const files = form.getAll('image').filter(f => f && typeof f.arrayBuffer === 'function');
      if (!files.length) {
        return new Response(JSON.stringify({ error: '没有收到图片' }), { status: 400, headers: cors });
      }
      const token = await getAccessToken(env);
      const keywords = [];
      for (const file of files) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (bytes.length > 4 * 1024 * 1024) continue;
        const base64 = bytesToBase64(bytes);
        const body = 'image=' + encodeURIComponent(base64);
        const res = await fetch(`${RECOGNIZE_URL}?access_token=${token}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body,
        });
        const data = await res.json();
        if (data && Array.isArray(data.result)) {
          data.result.forEach(r => {
            if (r && r.keyword && (r.score == null || r.score >= 0.005)) keywords.push(String(r.keyword));
          });
        }
      }
      const names = Array.from(new Set(keywords)).slice(0, 8);
      return new Response(JSON.stringify({ names }), {
        status: 200,
        headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' },
      });
    } catch (e) {
      return new Response(JSON.stringify({ error: e.message || '识别失败' }), {
        status: 500,
        headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' },
      });
    }
  },
};
