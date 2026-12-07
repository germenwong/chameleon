'use strict';

/* ------------------------------------------------------------------ */
/* 常量 & 元素                                                         */
/* ------------------------------------------------------------------ */

// 默认用 PC UA + 缩小缩放：小窗里也能完整显示桌面版网页（抖音等）
const DESKTOP_UA = navigator.userAgent
  .replace(/\sElectron\/[\d.]+/i, '')
  .replace(/\smoyu-window\/[\d.]+/i, '');

const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ' +
  'Version/17.6 Mobile/15E148 Safari/604.1';

// 缩小显示桌面版网页：默认取最小值（内容更完整），ZOOM_MAX 为上限
const DEFAULT_ZOOM = 0.4;
const ZOOM_MIN = 0.2;
const ZOOM_MAX = 0.5;
const ZOOM_STEP = 0.05;


const els = {
  titlebar: document.getElementById('titlebar'),
  stage: document.getElementById('stage'),
  btnMin: document.getElementById('btnMin'),
  btnMute: document.getElementById('btnMute'),
  btnMode: document.getElementById('btnMode'),
  btnClose: document.getElementById('btnClose'),
  btnHome: document.getElementById('btnHome'),
  btnPaste: document.getElementById('btnPaste'),
  quickLinks: Array.from(document.querySelectorAll('.quick-link')),
  skinLayer: document.getElementById('skinLayer'),
  brandText: document.getElementById('brandText'),
  brandDot: document.getElementById('brandDot'),
  toast: document.getElementById('toast'),
};

const state = {
  skin: 'ad',
  mode: 'ad',
  alwaysOnTop: true,
  muted: false,
  desktopUA: true,
  zoom: DEFAULT_ZOOM,
};

/* ------------------------------------------------------------------ */
/* webview 创建（属性必须在 attach 之前设置才算数）                     */
/* ------------------------------------------------------------------ */

const view = document.createElement('webview');
view.className = 'view';
view.setAttribute('useragent', DESKTOP_UA);
view.setAttribute('allowpopups', '');
view.setAttribute('src', 'about:blank');
els.stage.prepend(view);

let guestReady = false;
const guestQueue = [];

function callGuest(fn) {
  if (guestReady) {
    try {
      fn();
    } catch (err) {
      console.warn('[guest]', err);
    }
    return;
  }
  guestQueue.push(fn);
}

/* ------------------------------------------------------------------ */
/* 通用 UI                                                             */
/* ------------------------------------------------------------------ */

let toastTimer = 0;
function toast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), 1800);
}

function reportState() {
  window.desktop.reportState({ mode: state.mode, alwaysOnTop: state.alwaysOnTop });
}

/* ------------------------------------------------------------------ */
/* URL 处理                                                            */
/* ------------------------------------------------------------------ */

function normalizeUrl(raw) {
  const text = String(raw || '').trim();
  if (!text) return null;
  if (/^https?:\/\/\S+$/i.test(text)) return text;
  // 允许从网站复制的 www.xxx.com/xxx 形式
  if (/^(?:[\w-]+\.)+[a-z]{2,}(?:[/:?#]\S*)?$/i.test(text)) return `https://${text}`;
  return null;
}

function loadUrl(raw) {
  const url = normalizeUrl(raw);
  if (!url) {
    toast('不是有效的 http / https 链接');
    return;
  }
  document.body.classList.add('has-url');

  callGuest(() => {
    // 每次导航前同步 UA，保证首个请求就是目标 UA
    view.setUserAgent(state.desktopUA ? DESKTOP_UA : MOBILE_UA);
    view.loadURL(url).catch(() => {
      toast('页面加载失败');
    });
  });

  // 伪广告模式下网页被整屏广告挡住，提示一下怎么切过去
  if (state.mode === 'ad') toast('已加载，点标题栏的小龙图标查看');
}

/** 回到起始页：清空当前网页，重新选择 */
function goHome() {
  document.body.classList.remove('has-url');
  callGuest(() => {
    view.stop();
    view.loadURL('about:blank').catch(() => {});
  });
  toast('已回到起始页');
}

function reload() {
  callGuest(() => view.reload());
}

function goBack() {
  callGuest(() => {
    if (view.canGoBack()) view.goBack();
  });
}

function goForward() {
  callGuest(() => {
    if (view.canGoForward()) view.goForward();
  });
}

/* ------------------------------------------------------------------ */
/* 网页缩放（小窗完整显示桌面版网页的关键）                             */
/* ------------------------------------------------------------------ */

function applyZoom() {
  callGuest(() => view.setZoomFactor(state.zoom));
}

function setZoom(next, { quiet = false } = {}) {
  state.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(next * 100) / 100));
  applyZoom();
  if (!quiet) toast(`网页缩放 ${Math.round(state.zoom * 100)}%`);
}

function toggleUA() {
  state.desktopUA = !state.desktopUA;
  callGuest(() => view.setUserAgent(state.desktopUA ? DESKTOP_UA : MOBILE_UA));
  callGuest(() => view.reload());
  toast(state.desktopUA ? '已切换到电脑版网页' : '已切换到移动版网页');
}

/* ------------------------------------------------------------------ */
/* 模式 / 置顶 / 静音                                                   */
/* ------------------------------------------------------------------ */

function applyMode(mode, { notify = true } = {}) {
  state.mode = mode;
  document.body.dataset.mode = mode;
  els.btnMode.title = mode === 'ad'
    ? '当前：伪装模式（点击看网页）'
    : '当前：摸鱼模式（点击切回伪装）';
  if (notify) reportState();
  // 只改外壳 CSS，webview 不动 → 不刷新、不丢播放进度
}

function toggleMode() {
  applyMode(state.mode === 'ad' ? 'moyu' : 'ad');
}

function toggleMute() {
  state.muted = !state.muted;
  els.btnMute.classList.toggle('muted', state.muted);
  els.btnMute.title = state.muted ? '取消静音' : '静音';
  callGuest(() => view.setAudioMuted(state.muted));
}

/* ------------------------------------------------------------------ */
/* 伪装皮                                                              */
/* ------------------------------------------------------------------ */

const SKINS = window.SKINS || [];
let skinStyleEl = null;

/** 切皮：只换内容，不动窗口尺寸 */
function applySkin(id, { persist = true } = {}) {
  const skin = SKINS.find((item) => item.id === id) || SKINS[0];
  if (!skin) return;

  state.skin = skin.id;

  if (!skinStyleEl) {
    skinStyleEl = document.createElement('style');
    skinStyleEl.id = 'skinStyle';
    document.head.appendChild(skinStyleEl);
  }
  skinStyleEl.textContent = skin.css;
  els.skinLayer.innerHTML = skin.html;
  els.brandText.textContent = skin.brand;
  els.brandDot.style.background = skin.accent;

  if (persist) window.desktop.saveSkin(skin.id);
}

/* 事件绑定                                                            */
/* ------------------------------------------------------------------ */

// 皮里的"关闭"（比如广告的 ×）点了就切到摸鱼
els.skinLayer.addEventListener('click', (event) => {
  if (event.target.closest('.close')) applyMode('moyu');
});

els.btnHome.addEventListener('click', goHome);
els.btnMin.addEventListener('click', () => window.desktop.minimize());
els.btnClose.addEventListener('click', () => window.desktop.quit());
els.btnMode.addEventListener('click', toggleMode);
els.btnMute.addEventListener('click', toggleMute);

els.btnPaste.addEventListener('click', async () => {
  const text = await window.desktop.readClipboard();
  const url = normalizeUrl(text);
  if (url) loadUrl(url);
  else toast('剪贴板里没有可用的链接');
});

els.quickLinks.forEach((btn) => {
  btn.addEventListener('click', () => loadUrl(btn.dataset.url));
});

/* 自绘标题栏拖动：按住鼠标才算"拖动中"，松手（pointerup）才交给主进程吸附 */
let dragPointerId = null;

els.titlebar.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  if (event.target.closest('button')) return;
  dragPointerId = event.pointerId;
  els.titlebar.setPointerCapture(event.pointerId);
  window.desktop.dragStart(event.screenX, event.screenY);
  event.preventDefault();
});

els.titlebar.addEventListener('pointermove', (event) => {
  if (dragPointerId === null || event.pointerId !== dragPointerId) return;
  window.desktop.dragMove(event.screenX, event.screenY);
});

const endWindowDrag = (event) => {
  if (dragPointerId === null) return;
  dragPointerId = null;
  window.desktop.dragEnd();
};

els.titlebar.addEventListener('pointerup', endWindowDrag);
els.titlebar.addEventListener('pointercancel', endWindowDrag);
// 指针捕获被系统抢走时也要收尾，否则会一直停在"拖动中"
els.titlebar.addEventListener('lostpointercapture', endWindowDrag);

/* 自定义缩放：贴屏幕的边不响应（否则会被位置约束顶回去，看起来像反向） */
const resizeHandles = Array.from(document.querySelectorAll('.rz'));

function applyResizeEdges(list) {
  const enabled = new Set(String(list || '').split(',').filter(Boolean));
  resizeHandles.forEach((handle) => {
    handle.classList.toggle('disabled', !enabled.has(handle.dataset.edge));
  });
}

resizeHandles.forEach((handle) => {
  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const edge = handle.dataset.edge;
    handle.setPointerCapture(event.pointerId);
    window.desktop.resizeBegin(edge, event.screenX, event.screenY);

    const onMove = (moveEvent) => window.desktop.resizeMove(moveEvent.screenX, moveEvent.screenY);
    const onUp = () => {
      window.desktop.resizeEnd();
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onUp);
      handle.removeEventListener('pointercancel', onUp);
    };

    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
    handle.addEventListener('pointercancel', onUp);
  });
});

/* 主进程菜单 / 托盘来的命令 */
window.desktop.onCommand((cmd) => {
  if (typeof cmd === 'string' && cmd.startsWith('skin:')) {
    applySkin(cmd.slice(5));
    return;
  }

  if (typeof cmd === 'string' && cmd.startsWith('edges:')) {
    applyResizeEdges(cmd.slice(6));
    return;
  }

  if (typeof cmd === 'string' && cmd.startsWith('toast:')) {
    toast(cmd.slice(6));
    return;
  }

  switch (cmd) {
    case 'mode:ad': applyMode('ad'); break;
    case 'mode:moyu': applyMode('moyu'); break;
    case 'mode:toggle': toggleMode(); break;
    case 'reload': reload(); break;
    case 'back': goBack(); break;
    case 'forward': goForward(); break;
    case 'zoom:in': setZoom(state.zoom + ZOOM_STEP); break;
    case 'zoom:out': setZoom(state.zoom - ZOOM_STEP); break;
    case 'zoom:reset': setZoom(DEFAULT_ZOOM); break;
    case 'pin:true': state.alwaysOnTop = true; break;
    case 'pin:false': state.alwaysOnTop = false; break;
    default: break;
  }
});

/* 窗口重新获得焦点时，浏览器会自动把焦点给第一个按钮，出现难看的焦点环 */
window.addEventListener('focus', () => {
  const active = document.activeElement;
  if (active && active.tagName === 'BUTTON') active.blur();
});

/* 快捷键（焦点在外壳时生效） */
window.addEventListener('keydown', (event) => {
  const mod = event.metaKey || event.ctrlKey;
  if (!mod) return;
  const key = event.key.toLowerCase();

  if (key === 'r') { event.preventDefault(); reload(); return; }
  if (key === '0') { event.preventDefault(); setZoom(DEFAULT_ZOOM); return; }
  if (event.key === '=' || event.key === '+') { event.preventDefault(); setZoom(state.zoom + ZOOM_STEP); return; }
  if (event.key === '-') { event.preventDefault(); setZoom(state.zoom - ZOOM_STEP); return; }
  if (event.shiftKey && key === 'u') { event.preventDefault(); toggleUA(); }
});

/* ------------------------------------------------------------------ */
/* webview 状态监听                                                    */
/* ------------------------------------------------------------------ */

view.addEventListener('dom-ready', () => {
  guestReady = true;
  while (guestQueue.length) {
    const fn = guestQueue.shift();
    try {
      fn();
    } catch (err) {
      console.warn('[guest]', err);
    }
  }
  // 静音状态要跟着每次导航走
  callGuest(() => view.setAudioMuted(state.muted));
});

view.addEventListener('did-start-loading', () => document.body.classList.add('loading'));
view.addEventListener('did-stop-loading', () => document.body.classList.remove('loading'));

// 缩放因子按站点记录：新页面一开始就应用，避免加载完成后重排
view.addEventListener('did-navigate', applyZoom);

view.addEventListener('did-fail-load', (event) => {
  if (event.errorCode === -3) return; // ERR_ABORTED：多为主动中断
  toast(`加载失败：${event.errorDescription || event.errorCode}`);
});

/* ------------------------------------------------------------------ */
/* 初始化                                                              */
/* ------------------------------------------------------------------ */

applySkin(window.desktop.initialSkin || 'ad', { persist: false });
applyMode('ad', { notify: false });
reportState();
