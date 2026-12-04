/* 鲜知 FreshSense · 二维码同步工具（本地生成/扫描，不依赖后端） */
(function () {
  function encode(state) {
    return LZString.compressToEncodedURIComponent(JSON.stringify(state));
  }

  function encodeFast(groups) {
    const payload = LZString.compressToEncodedURIComponent(JSON.stringify(groups));
    return 'FS2|' + payload;
  }

  function decode(code) {
    const text = String(code || '').trim();
    if (text.startsWith('FS1|')) return { v: 1, fast: true, raw: text };
    if (text.startsWith('FS2|')) {
      const raw = LZString.decompressFromEncodedURIComponent(text.slice(4));
      if (!raw) throw new Error('同步码格式不正确');
      const groups = JSON.parse(raw);
      if (!Array.isArray(groups)) throw new Error('同步码格式不正确');
      return { v: 1, fast: true, groups: groups };
    }
    const raw = LZString.decompressFromEncodedURIComponent(text);
    if (!raw) throw new Error('同步码格式不正确');
    const state = JSON.parse(raw);
    if (!state || state.v !== 1) throw new Error('同步码版本不兼容');
    return state;
  }

  function makeSvg(code) {
    if (qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) {
      qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    }
    const build = level => {
      const qr = qrcode(0, level);
      qr.addData(code);
      qr.make();
      return qr.createSvgTag(6, 4);
    };
    try { return build('M'); }
    catch (e) { return build('L'); }
  }

  let stream = null;
  let raf = 0;
  let active = false;

  function stop() {
    active = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      stream = null;
    }
  }

  function start(video, onCode, onError) {
    stop();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onError('当前浏览器不支持相机扫描');
      return;
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then(s => {
        stream = s;
        active = true;
        video.srcObject = s;
        video.setAttribute('playsinline', '');
        video.muted = true;
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(e => {
            stop();
            onError('相机预览启动失败：' + (e && e.message ? e.message : '请允许自动播放'));
          });
        }
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const tick = () => {
          if (!active) return;
          if (video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const result = jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' });
            if (result && result.data) {
              stop();
              onCode(result.data);
              return;
            }
          }
          raf = requestAnimationFrame(tick);
        };
        tick();
      })
      .catch(e => onError('无法打开相机：' + (e && e.message ? e.message : '请检查权限')));
  }

  function encodeDish(d) {
    if (!d) return '';
    return [d.name || '', d.emoji || '🍽️', d.minutes || 15, (d.ingredients || []).slice(0, 8).join(','), (d.steps || []).slice(0, 3).join(',')].join('*');
  }

  function decodeDish(text) {
    if (!text) return null;
    const a = text.split('*');
    return { name: a[0] || '', emoji: a[1] || '🍽️', minutes: Number(a[2]) || 15,
      ingredients: (a[3] || '').split(',').filter(Boolean), steps: (a[4] || '').split(',').filter(Boolean), custom: false };
  }

  function encodeRecognized(rec) {
    if (!rec || !Array.isArray(rec.items)) return '';
    const rows = rec.items.slice(0, 8).map(x => [x.name, x.qty, x.unit].join('*')).join(';');
    return [rec.source || '识别', rec.at || Date.now(), rows].join('~');
  }

  function decodeRecognized(text) {
    if (!text) return null;
    const a = text.split('~');
    return { source: a[0] || '识别', at: Number(a[1]) || Date.now(),
      items: (a[2] || '').split(';').filter(Boolean).map(row => {
        const b = row.split('*');
        return { name: b[0], qty: Number(b[1]) || 1, unit: b[2] || '份' };
      }) };
  }

  window.QRSync = { encode, encodeFast, decode, encodeDish, decodeDish, encodeRecognized, decodeRecognized, makeSvg, start, stop };
})();
