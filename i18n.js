/* 鲜知 FreshSense · 全站中英切换（运行时 DOM 翻译层）
 * 原理：维护中文→英文词典，用 MutationObserver 监听 DOM 变化，
 * 对文本节点/常见属性做「最长短语优先」替换；切回中文时还原原文。
 */
(function () {
  const LANG_KEY = 'freshSense3.lang';

  // 中文 → 英文词条（键按长度降序匹配，避免短词先替换破坏长词）
  const DICT = {
    // 品牌 / 导航 / 标题
    '鲜知 FreshSense 3.0 · 手机 App': 'FreshSense 3.0 · Mobile App',
    '鲜知': 'FreshSense', '我的冰箱': 'My Fridge', '今日食谱': "Today's Recipes",
    '菜谱详情': 'Recipe Details', '购物车': 'Cart', '商品详情': 'Product Details',
    '冰箱已连接': 'Fridge Connected', '我的': 'Mine', '添加食材': 'Add Food', '添加': 'Add',
    '鲜知 · 你家的食材管家': 'FreshSense · Your Food Manager',
    // 顶部 / 状态
    '临期': 'expiring', '件': 'items', '已过期': 'expired', '新鲜': 'fresh',
    // 首页
    '你的冰箱': 'Your Fridge', '快到期': 'expiring soon', '优先吃掉': 'eat these first',
    '今日临期提醒': "Today's Expiry Alerts", '以下食材即将过期，建议优先食用': 'These items expire soon — eat them first',
    '还剩': '', '天': ' days', '保质至': 'Best before',
    '临期食材': 'Expiring items', '看看今天吃什么': "What's for today", '按位置找食材': 'Find by location',
    '冰箱分区按真实位置管理，冷藏、冷冻一目了然。': 'Organize by real fridge zones — chilled and frozen at a glance.',
    '按紧急程度排序；以后有快到期食材时，越靠前越该先吃掉。': 'Sorted by urgency; the sooner it expires, the higher it appears.',
    '匹配你的冰箱': 'Match your fridge', '点这里切换冰箱类型，让分区和你家冰箱一致。': 'Tap to switch fridge type so zones match yours.',
    '添加第一份食材': 'Add your first item', '点这个入口手动录入，也可以点话筒直接说出来。': "Tap here to add manually, or use the mic to speak.",
    '先看临期提醒': 'Check expiring alerts', '欢迎来到全新的鲜知': 'Welcome to FreshSense',
    '这是一个还没有数据的全新冰箱。跟着提示点一遍，完成一次完整探索。': 'This is a brand-new empty fridge. Follow the hints for a full tour.',
    '探索完成': 'Tour complete', '你已经走完一遍核心流程。现在开始管理你的冰箱吧。': 'You have finished the core tour. Start managing your fridge.',
    // 分区
    '冷藏室上层': 'Fridge · Top Shelf', '冷藏室中层': 'Fridge · Middle Shelf',
    '冷藏室下层': 'Fridge · Bottom Shelf', '果蔬抽屉': 'Crisper Drawer', '冷冻室': 'Freezer',
    '上层': 'Top', '中层': 'Middle', '下层': 'Bottom', '冷冻': 'Freezer', '冷藏': 'Chilled',
    // 新鲜度
    '新鲜度': 'Freshness', '充足': 'Plenty', '注意': 'Caution', '尽快食用': 'Use soon',
    // 添加面板
    '手动': 'Manual', '推荐': 'Recommended', '拍照识别': 'Photo ID', '扫包装': 'Scan Label',
    '手动录入': 'Manual entry', '拍照': 'Take photo', '相册导入': 'From Gallery',
    '识别并入库': 'Identify & Add', '确认添加': 'Confirm Add', '取消': 'Cancel',
    '上传食材照片，本地 AI 自动识别后入库': 'Upload a photo; local AI identifies and adds it',
    '拍照或从相册导入，AI 自动识别入库': 'Take or import a photo; AI identifies and adds it',
    '扫包装条码，自动识别名称和保质期': 'Scan a barcode to auto-fill name and shelf life',
    '识别模型较大、网络慢时可': 'If the model is slow, use ', '扫包装条码': 'scan barcode',
    '自动填名字和保质期': 'to auto-fill name and shelf life', '手动录入': 'manual entry',
    '也能在手动页点话筒说出来': 'or tap the mic on the manual tab',
    '也可以': 'You can also ', '查不到可': 'If not found, ',
    '上传 1 张或多张照片，自动识别入库': 'Upload one or more photos to auto-add',
    '手动填写，也可以点话筒说出来': 'Fill in manually, or tap the mic to speak',
    '一次记多件，确认后一起入库': 'Add several at once, then confirm together',
    '说一句或写一句，自动拆成食材': 'Say or type a sentence; auto-split into ingredients',
    '请填写商品名称': 'Please enter the product name', '请先扫描包装条码': 'Please scan a barcode first',
    '请先上传照片并完成识别': 'Please upload a photo and finish recognition',
    '没有可入库的识别结果': 'No recognizable items', '识别完成，点「识别并入库」确认': 'Recognition done — tap Identify & Add',
    '请把手机靠近冰箱的 NFC 感应区…': 'Hold your phone near the fridge NFC area…',
    '碰一碰成功，已连接冰箱': 'Tap successful — fridge connected',
    '此浏览器不支持 NFC，已用模拟联动（其他标签页会收到）': 'NFC unsupported here; used simulation (other tabs notified)',
    '未授权': 'not authorized', '请确认支持 NFC': 'NFC may be unsupported', '已用模拟联动': 'used simulation',
    // 包装识别
    '扫描包装条码': 'Scan package barcode', '相册里的条码': 'Barcode from gallery',
    '已识别商品，请核对信息': 'Product found — please verify',
    '没查到商品，请手动填写': 'Not found — please fill in manually',
    '名称': 'Name', '保质期（天）': 'Shelf life (days)', '存放位置': 'Storage location',
    '信息来自 Open Food Facts，保质期是按品类估算，请按包装实际修改。': 'Info from Open Food Facts; shelf life is estimated by category — adjust to the label.',
    '正在识别包装条码…': 'Reading barcode…', '没识别到条码，请手动填写': 'No barcode found — fill in manually',
    '没查到该商品，请手动填写': 'Product not found — fill in manually',
    '识别成功，请核对信息': 'Found it — please verify',
    // 食谱
    '用掉临期': 'use expiring', '建议补货': 'Suggested restock', '点食材可直接加入购物车': 'Tap an item to add to cart',
    '暂时不用补货': 'No restock needed', '已有': 'Have', '需补': 'Need',
    '一键加入购物车 · 去结算': 'Add all to cart · Checkout', '已加入购物车 · 去结算': 'Added to cart · Checkout',
    '所需食材已加入购物车': 'Ingredients added to cart', '缺失食材已加入购物车': 'Missing items added to cart',
    '看教学视频': 'Watch tutorial', '食材': 'ingredients', '样': 'items',
    // 购物车 / 补货
    '全选': 'Select all', '合计': 'Total', '结算': 'Checkout', '管理': 'Manage', '完成': 'Done',
    '删除所选': 'Delete selected', '删除': 'Delete', '加入购物车': 'Add to cart',
    '已加入购物车': 'Added to cart', '这款暂时没有同款商品': 'No matching product',
    '没有待补货商品': 'No items to restock', '已加到购物车': 'Added to cart',
    '购物车是空的': 'Your cart is empty', '去逛逛': 'Browse',
    '这款': 'This item', '暂时没有同款商品': 'has no matching product',
    // 我的 / 设置
    '账号与设置': 'Account & Settings', 'Wi-Fi 连接': 'Wi-Fi Connection', '已配网': 'Connected',
    '重新配网': 'Reconnect', '碰一碰': 'Tap to Connect', '已开启 · 手机靠近冰箱感应区即可查看': 'On — tap phone near fridge to view',
    '未开启 · 请靠近冰箱感应区': 'Off — move near the fridge sensor', '感应连接': 'Connect',
    '系统版本': 'System Version', '已是最新版本': 'Up to date', '有可用更新': 'Update available',
    '冰箱型号': 'Fridge Model', '更换': 'Change', '账号': 'Account',
    '数据已保存在本机': 'Data saved on this device', '退出登录': 'Log out',
    '语言': 'Language', '中文': 'Chinese', 'English': 'English', '切换语言': 'Switch language',
    '点击切换为英文': 'Tap to switch to English', '点击切换为中文': 'Tap to switch to Chinese',
    '配网指南': 'Setup Guide', '知道了': 'Got it',
    // 登录
    '登录你的账号，冰箱数据自动保存': 'Sign in to sync your fridge data',
    '登录': 'Log In', '注册': 'Sign Up', '注册并进入': 'Create & Enter',
    '用户名': 'Username', '密码': 'Password', '请输入用户名': 'Enter username',
    '密码至少 4 位': 'Password at least 4 characters', '用户名已存在': 'Username already exists',
    '用户不存在': 'User not found', '密码错误': 'Wrong password',
    '本地存储不可用': 'Local storage unavailable', '已退出登录': 'Logged out',
    '数据保存在本机浏览器，换设备不会同步': 'Data stays on this browser; no cross-device sync',
    '输入用户名': 'Enter username', '至少 4 位': 'At least 4 characters',
    // 通用提示
    '确认': 'Confirm', '返回': 'Back', '关闭': 'Close', '知道了': 'Got it',
    '已加入': 'Added', '已放入': 'Added to ', '个分区': ' zones',
    '暂无数据': 'No data', '加载中': 'Loading', '保存成功': 'Saved', '操作成功': 'Done',
    '请选择图片': 'Please choose an image', '图片读取失败': 'Failed to read image',
    '正在联网识别…': 'Recognizing online…', '正在识别照片…': 'Analyzing photo…',
    '正在准备识别模型…首次使用需下载模型，请稍候': 'Preparing recognition model — first use downloads the model, please wait',
    '识别失败：': 'Recognition failed: ', '服务返回': 'Server returned',
    '没有识别出食材，请换张更清晰的照片或用手动录入': 'No food detected — try a clearer photo or manual entry',
    '点可移除': '— tap to remove',
    '已连接你的冰箱': 'Fridge connected', '这是冰箱里最新的食材情况': "Latest items in your fridge",
    '待补': 'To restock', '刚买的': 'Just bought', '快到期提醒': 'Expiry alert',
    '手动添加': 'Manual', '快速录入': 'Quick add', 'NFC 碰一碰': 'NFC tap', 'App 下单': 'App order',
    '来源': 'Source', '数量': 'Quantity', '到期': 'Expires', '剩余': 'Left',
    '按分区查看': 'View by zone', '全部食材': 'All items', '搜索食材': 'Search food',
    '冰箱里没有食材': 'Your fridge is empty', '添加第一份食材吧': 'Add your first item',
    '今日': 'Today', '本周': 'This week', '推荐': 'Recommended',
    '为你推荐': 'Recommended for you', '用临期食材做点好吃的': 'Cook something with expiring items',
    '开始挑选': 'Start browsing', '换个菜': 'Another dish', '做这道菜': 'Cook this',
    '所需食材': 'Ingredients needed', '已有食材': 'Items you have',
    '点这里开始挑菜': 'Tap to pick a recipe',
    '食谱会优先推荐能用掉临期食材的菜，点这里开始挑菜。': 'Recipes prioritize using expiring items — tap to pick one.',
    '在购物车看要补的货': 'See restock items in the cart',
    '推荐缺的食材已经放进购物车，勾选后结算，买完自动同步到冰箱。': 'Missing items are in the cart — check out and they sync to your fridge.',
    '购物': 'Shop', '食谱': 'Recipes', '家庭': 'Home', '设备': 'Device',
    '下载模型': 'Download model', '网络慢': 'slow network', '可用': 'available',
    '温度': 'Temperature', '冷藏': 'Chilled', '冷冻': 'Frozen',
    '模式': 'Mode', '节能': 'Eco', '速冷': 'Quick chill',
    '冰箱状态': 'Fridge Status', '在线': 'Online', '离线': 'Offline',
    '食材总量': 'Total items', '即将过期': 'Expiring soon',
    '把缺的食材加入购物车': 'Add missing items to cart',
    '缺的食材': 'Missing ingredients', '加入': 'Add',
    '暂无临期食材': 'No expiring items', '冰箱状态良好': 'Your fridge looks good',
    '太棒了': 'Great', '继续': 'Continue', '跳过': 'Skip', '下一步': 'Next',
    '确认删除': 'Confirm delete', '删除后不可恢复': 'This cannot be undone',
    '编辑': 'Edit', '保存': 'Save', '重置': 'Reset', '全部': 'All',
    '份': 'serving', '个': 'pcs', '枚': 'pcs', '盒': 'box', '袋': 'bag', '瓶': 'bottle',
    '杯': 'cup', '块': 'piece', '根': 'pcs', '颗': 'pcs', '把': 'bunch',
    '新鲜鸡蛋 6 枚装': 'Fresh Eggs · 6 pcs', '全脂牛奶 1L': 'Whole Milk 1L',
    '黄心土豆 1 斤装': 'Yellow Potatoes · 500g', '新鲜牛腩 500g': 'Fresh Beef Brisket 500g',
    '沙瓤番茄 4 个装': 'Juicy Tomatoes · 4 pcs'
  };

  const entries = Object.keys(DICT).sort((a, b) => b.length - a.length);
  let lang = 'zh';
  try { lang = localStorage.getItem(LANG_KEY) || 'zh'; } catch (e) {}

  function translate(text) {
    if (!text || lang !== 'en') return text;
    let out = String(text);
    for (const k of entries) {
      if (out.indexOf(k) !== -1) out = out.split(k).join(DICT[k]);
    }
    return out;
  }

  // 记录原始文本，切回中文时还原
  const origText = new WeakMap();
  function translateNode(node) {
    if (node.nodeType !== 3) return; // 只处理文本节点
    const raw = node.nodeValue;
    if (!raw || !/[\u4e00-\u9fff]/.test(raw)) return;
    if (!origText.has(node)) origText.set(node, raw);
    const base = origText.get(node);
    const next = translate(base);
    if (next !== node.nodeValue) node.nodeValue = next;
  }
  function restoreNode(node) {
    if (node.nodeType !== 3) return;
    if (origText.has(node)) node.nodeValue = origText.get(node);
  }
  function walk(root, fn) {
    if (!root) return;
    const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = it.nextNode())) fn(n);
  }
  const roots = () => ['#app', '.app-topbar', '.app-dock', '.tab-bar', '#modal-root', '#tour-root', '#toast-root', '#auth-root']
    .map(s => document.querySelector(s)).filter(Boolean);

  function apply() {
    observer.disconnect();
    try {
      roots().forEach(r => walk(r, lang === 'en' ? translateNode : restoreNode));
    } finally {
      reconnect();
    }
  }
  function setLang(next) {
    lang = next === 'en' ? 'en' : 'zh';
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
    apply();
  }
  function getLang() { return lang; }

  // 自动监听 DOM 变化，覆盖动态渲染（renderApp / modal / toast / tour）
  let scheduled = false;
  function scheduleApply() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => { scheduled = false; if (lang === 'en') apply(); }, 0);
  }
  const observer = new MutationObserver(scheduleApply);
  function reconnect() {
    roots().forEach(r => observer.observe(r, { childList: true, subtree: true, characterData: true }));
  }
  function boot() {
    const start = () => {
      reconnect();
      apply();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }
  boot();

  window.I18n = { apply, setLang, getLang, t: translate, DICT };
})();
