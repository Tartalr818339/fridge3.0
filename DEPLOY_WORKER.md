# 拍照识别联网加速 · 部署说明（约 10 分钟）

目标：把拍照识别从"手机下载 17MB 模型、转圈很久"改成"拍照后 1~2 秒出结果"。
密钥放在 Cloudflare Worker 服务端，网页里看不到，安全。

---

## 第 1 步：申请百度智能云的免费识别密钥

1. 打开 https://cloud.baidu.com/ ，注册并登录（个人账号即可）。
2. 进入「控制台」→ 顶部搜索框搜「图像识别」→ 进入「图像识别」产品页。
3. 点「立即使用 / 创建应用」，随便建一个应用（名称如 `fresh-app`）。
4. 创建后会看到 **API Key** 和 **Secret Key**，复制保存好。
5. 通用物体识别有免费调用额度，个人作品集完全够用。

> 如果找不到入口：控制台 → 产品服务 → 人工智能 → 图像识别。

## 第 2 步：部署 Worker（ Cloudflare ）

1. 注册 https://dash.cloudflare.com/ （免费）。
2. 左侧菜单进入 **Workers 和 Pages** → **创建 Worker** → 名字随便填（如 `fresh-vision`）→ 部署。
3. 点「编辑代码」，把里面的内容全部删掉，粘贴本目录 `worker.js` 的全部代码，点「部署」。
4. 回到该 Worker 页面 → **设置** → **变量** → **环境变量**，添加两条：
   - 变量名 `BAIDU_API_KEY`，值填第 1 步的 API Key
   - 变量名 `BAIDU_SECRET_KEY`，值填第 1 步的 Secret Key
   （类型选“文本”，不要勾“加密”也能用；勾了更安全）
5. 添加后点「部署」使变量生效。Worker 的访问地址形如：
   `https://fresh-vision.你的账号名.workers.dev`
   浏览器打开它，显示「method not allowed」是正常的，说明已在运行。

## 第 3 步：把地址填进网页

把 `index.html` 里这一行：

```js
window.FRESH_VISION = { endpoint: '' };
```

改成（换成你自己的 Worker 地址）：

```js
window.FRESH_VISION = { endpoint: 'https://fresh-vision.你的账号名.workers.dev' };
```

然后按之前的方式提交并推送到 GitHub：

```
git add -A
git commit -m "enable cloud vision"
git push origin main
```

等 1~2 分钟，打开 https://tartalr818339.github.io/fridge3.0/ 即可。
建议把缓存版本号 `v=80` 改成 `v=81`（index.html 里 css 和三个 js 都要改），避免浏览器缓存旧文件。

---

## 完成后效果

- 拍照 → 照片立刻显示在框里 → 1~2 秒返回识别到的食材 → 点「识别并入库」完成。
- 不再需要下载 17MB 模型，不再转圈。
- 微信里打开同样可用（只要能访问你的 workers.dev 地址）。

## 常见问题

- **识别结果为空**：换张主体清晰、光线好的单一食材照片；百度对包装食品、多个食材混拍的识别率有限。
- **提示 Worker 未配置密钥**：第 2 步环境变量没填或没重新部署。
- **提示跨域/CORS**：`worker.js` 已内置 CORS 头，正常不会出现；若用了自定义域名请放行 POST。
