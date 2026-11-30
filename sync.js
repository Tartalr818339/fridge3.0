/* 鲜知 FreshSense · 手机端与冰箱屏状态同步 */
(function () {
  const cfg = window.FRESH_SYNC || {};
  const endpoint = String(cfg.endpoint || '').trim().replace(/\/+$/, '');
  const device = String(cfg.device || 'fridge-home').trim() || 'fridge-home';
  const role = String(cfg.role || 'phone');
  const enabled = !!endpoint && cfg.enabled !== false;

  let lastSavedAt = 0;
  let pollTimer = null;
  let pushTimer = null;
  let pushing = false;

  function apiUrl() {
    return `${endpoint}/api/state?device=${encodeURIComponent(device)}&role=${encodeURIComponent(role)}`;
  }

  function markApplied(state) {
    if (state && typeof state.savedAt === 'number') lastSavedAt = state.savedAt;
  }

  async function pull() {
    if (!enabled) return null;
    const res = await fetch(apiUrl(), { method: 'GET', cache: 'no-store' });
    if (!res.ok) throw new Error('同步读取失败：' + res.status);
    const data = await res.json();
    return data && data.state && typeof data.state === 'object' ? data.state : null;
  }

  function push(state) {
    if (!enabled || !state || typeof state !== 'object') return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(async () => {
      if (pushing) return;
      pushing = true;
      try {
        const res = await fetch(apiUrl(), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...state, from: role }),
        });
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          markApplied({ savedAt: data.savedAt });
        }
      } catch (e) {
        /* 离线时静默失败，下一次状态变更会自动重试 */
      } finally {
        pushing = false;
      }
    }, 350);
  }

  function startPolling(onUpdate, interval) {
    if (!enabled || pollTimer) return;
    const ms = Math.max(2000, Number(interval) || 4000);
    pollTimer = setInterval(async () => {
      try {
        const state = await pull();
        if (state && (state.savedAt || 0) > lastSavedAt && typeof onUpdate === 'function') onUpdate(state);
      } catch (e) {
        /* 网络异常时等下一轮 */
      }
    }, ms);
  }

  function stopPolling() {
    clearInterval(pollTimer);
    pollTimer = null;
  }

  window.FreshSync = {
    enabled,
    pull,
    push,
    markApplied,
    startPolling,
    stopPolling,
    get lastSavedAt() { return lastSavedAt; },
  };
})();
