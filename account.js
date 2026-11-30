/* 鲜知 FreshSense · 本地账号与数据持久化
 * 静态站点无后端：账号用 localStorage 保存（密码加盐哈希，不明文），
 * 每个账号独立保存冰箱/购物车/补货/设备数据。刷新、关闭浏览器后数据仍在。
 */
(function (global) {
  const USERS_KEY = 'freshSense3.users';
  const SESSION_KEY = 'freshSense3.session';
  const DATA_PREFIX = 'freshSense3.data.v2.';

  function read(key, fallback) {
    try { const v = localStorage.getItem(key); return v != null ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  // 简易加盐哈希（非加密级，仅避免明文显示；本地原型足够）
  function hash(pwd, salt) {
    let h = 5381;
    const s = String(salt) + '::' + String(pwd);
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return 'h' + h.toString(16);
  }
  function users() { return read(USERS_KEY, {}); }

  const Account = {
    current() { return read(SESSION_KEY, null); },
    exists() { return Object.keys(users()).length > 0; },
    list() { return Object.keys(users()); },

    register(username, password) {
      const name = String(username || '').trim();
      if (!name) return { ok: false, msg: '请输入用户名' };
      if (String(password || '').length < 4) return { ok: false, msg: '密码至少 4 位' };
      const all = users();
      if (all[name]) return { ok: false, msg: '用户名已存在' };
      const salt = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      all[name] = { salt, pass: hash(password, salt), created: Date.now() };
      if (!write(USERS_KEY, all)) return { ok: false, msg: '本地存储不可用' };
      write(SESSION_KEY, name);
      return { ok: true, name };
    },

    login(username, password) {
      const name = String(username || '').trim();
      const all = users();
      const u = all[name];
      if (!u) return { ok: false, msg: '用户不存在' };
      if (u.pass !== hash(password, u.salt)) return { ok: false, msg: '密码错误' };
      write(SESSION_KEY, name);
      return { ok: true, name };
    },

    logout() {
      try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
    },

    dataKey() { return DATA_PREFIX + (this.current() || 'guest'); },

    // 保存某账号的数据快照
    save(snapshot) { return write(this.dataKey(), snapshot); },

    // 读取某账号的数据快照（无则返回 null）
    load() { return read(this.dataKey(), null); }
  };

  global.FreshAccount = Account;
})(window);
