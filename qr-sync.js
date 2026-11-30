/* 鲜知 FreshSense · 二维码同步工具（本地生成/扫描，不依赖后端） */
(function () {
  function encode(state) {
    return LZString.compressToEncodedURIComponent(JSON.stringify(state));
  }

  function encodeFast(groups) {
    return 'FS1|' + groups.map(group => group.map(row => row.join('*')).join(';')).join('|');
  }

  function decode(code) {
    const text = String(code || '').trim();
    if (text.startsWith('FS1|')) return { v: 1, fast: true, raw: text };
    const raw = LZString.decompressFromEncodedURIComponent(text);
    if (!raw) throw new Error('同步码格式不正确');
    const state = JSON.parse(raw);
    if (!state || state.v !== 1) throw new Error('同步码版本不兼容');
    return state;
  }

  function makeSvg(code) {
    const qr = qrcode(0, 'L');
    qr.addData(code);
    qr.make();
    return qr.createSvgTag(4, 2);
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
        video.play();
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

  window.QRSync = { encode, encodeFast, decode, makeSvg, start, stop };
})();
