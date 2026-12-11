'use strict';

const {
  app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, clipboard, session, screen, globalShortcut,
} = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const SKINS = require('./src/skins.js');

// 窗口尺寸：最小 390×280（16:10 左右的网页比例），默认就用最小
const MIN_WIDTH = 390;
const MIN_HEIGHT = 280;
const DEFAULT_WIDTH = MIN_WIDTH;
const DEFAULT_HEIGHT = MIN_HEIGHT;

/** 最大尺寸：宽度不超过屏幕一半，高度允许撑满 */
function maxSizeFor(area) {
  return {
    width: Math.max(MIN_WIDTH, Math.floor(area.width / 2)),
    height: Math.max(MIN_HEIGHT, area.height),
  };
}

// 吸附到角落时保留的安全边距（视觉边距，避让菜单栏 / Dock）
const SAFE_MARGIN = 8;
// 松手后多久开始吸附（拖动时 moved 连续触发，用防抖区分"松手"）
const SNAP_DEBOUNCE = 200;
// 动画时长 / 帧间隔
const ANIM_DURATION = 240;
const ANIM_FRAME = 16;
// 失去焦点后多久隐藏
const BLUR_HIDE_DELAY = 150;
// 收起后贴边的把手尺寸
const HANDLE_LONG = 72;
const HANDLE_SHORT = 22;

let win = null;
let tray = null;
let trayMenu = null;
let quitting = false;

// 动画 / 拖动防抖 / 隐藏状态
let animTimer = null;
let fadeTimer = null;
let animating = false;
let moveTimer = null;
let blurTimer = null;
let peeking = false;
let peekFrom = null;
let suppressHideUntil = 0;
let foldTimer = null;
let handleWin = null;
let peekFolded = null;

/** 与渲染进程同步的 UI 状态（托盘菜单要读） */
const uiState = { mode: 'ad', skin: 'ad', alwaysOnTop: true, hideOnBlur: true };

/** 自定义拖拽缩放的状态 */
let resizeSession = null;
/** 自绘拖动窗口的状态（按住鼠标期间存在） */
let dragSession = null;
/** 吸附过程中忽略 moved 回调 */
let snapping = false;

// 个人自用：允许网页（抖音等）无手势自动播放
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => showWindow());
  app.whenReady().then(bootstrap);
}

app.on('web-contents-created', (_event, contents) => {
  if (contents.getType() === 'webview') attachShortcutKeys(contents);
});

function bootstrap() {
  loadSettings();
  registerIpc();
  grantPermissions();
  registerGlobalShortcuts();
  createWindow();
  createTray();
  buildAppMenu();
}

/* ------------------------------------------------------------------ */
/* 设置持久化                                                          */
/* ------------------------------------------------------------------ */

function settingsFile() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function loadSettings() {
  try {
    const saved = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'));
    if (typeof saved.skin === 'string' && SKINS.some((item) => item.id === saved.skin)) {
      uiState.skin = saved.skin;
    }
    if (saved.shortcuts && typeof saved.shortcuts === 'object') {
      for (const action of SHORTCUT_ACTIONS) {
        const value = saved.shortcuts[action.id];
        if (typeof value === 'string' && value) shortcuts[action.id] = value;
      }
    }
  } catch (_) {
    // 第一次启动没有配置文件，用默认皮
  }
}

function persistSettings() {
  try {
    fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
    const payload = { skin: uiState.skin, shortcuts };
    fs.writeFileSync(settingsFile(), JSON.stringify(payload, null, 2));
  } catch (err) {
    console.warn('[settings] 保存失败', err.message);
  }
}

function setSkin(id) {
  if (!SKINS.some((item) => item.id === id)) return;
  uiState.skin = id;
  sendCommand('skin:' + id);
  persistSettings();
  refreshTrayMenu();
}

/* ------------------------------------------------------------------ */
/* 全局快捷键                                                          */
/* ------------------------------------------------------------------ */

// 所有动作的快捷键都可在「设置」里改，统一在这里定义
const SHORTCUT_ACTIONS = [
  { id: 'mode', label: '切换 伪装 / 摸鱼', def: 'CommandOrControl+Shift+M', global: true },
  { id: 'fold', label: '折叠 / 展开', def: 'F2', global: true },
  { id: 'back', label: '网页后退', def: 'CommandOrControl+[' },
  { id: 'forward', label: '网页前进', def: 'CommandOrControl+]' },
  { id: 'reload', label: '刷新网页', def: 'CommandOrControl+R' },
  { id: 'zoomIn', label: '放大网页', def: 'CommandOrControl+=' },
  { id: 'zoomOut', label: '缩小网页', def: 'CommandOrControl+-' },
  { id: 'zoomReset', label: '缩放重置', def: 'CommandOrControl+0' },
  { id: 'hide', label: '收起窗口', def: 'CommandOrControl+W' },
  { id: 'quit', label: '退出应用', def: 'CommandOrControl+Q' },
];

const DEFAULT_SHORTCUTS = Object.fromEntries(SHORTCUT_ACTIONS.map((action) => [action.id, action.def]));
let shortcuts = { ...DEFAULT_SHORTCUTS };
let modeShortcut = null;

let registeredGlobalShortcuts = [];

function registerGlobalShortcuts() {
  for (const { accelerator } of registeredGlobalShortcuts) {
    try {
      globalShortcut.unregister(accelerator);
    } catch (_) {
      // ignore
    }
  }
  registeredGlobalShortcuts = [];

  for (const action of SHORTCUT_ACTIONS) {
    if (!action.global) continue;

    const accelerator = shortcuts[action.id];
    if (!accelerator) continue;

    try {
      if (globalShortcut.register(accelerator, () => runGlobalAction(action.id))) {
        registeredGlobalShortcuts.push({ accelerator, actionId: action.id });
      } else {
        console.warn('[shortcut] 全局快捷键注册失败', action.label, accelerator);
      }
    } catch (err) {
      console.warn('[shortcut] 全局快捷键注册异常', action.label, accelerator, err.message);
    }
  }

  modeShortcut = shortcuts.mode && registeredGlobalShortcuts.some((item) => item.actionId === 'mode')
    ? shortcuts.mode
    : null;
}

function runGlobalAction(id) {
  if (id === 'mode') sendCommand('mode:toggle');
  else if (id === 'fold') toggleWindow();
}

/** 'CommandOrControl+Shift+M' → '⌘⇧M' / 'Ctrl+Shift+M' */
function shortcutLabel(accelerator) {
  if (!accelerator) return '未注册';
  const parts = accelerator.split('+');
  if (process.platform !== 'darwin') {
    return parts.map((part) => (part === 'CommandOrControl' ? 'Ctrl' : part)).join('+');
  }
  return parts
    .map((part) => ({
      CommandOrControl: '⌘',
      Command: '⌘',
      Shift: '⇧',
      Alt: '⌥',
      Control: '⌃',
    }[part] || part))
    .join('');
}

/** 'CommandOrControl+=` → { key: '=', meta: true, ... } */
function parseAccelerator(accelerator) {
  const parts = String(accelerator || '').split('+').filter(Boolean);
  const key = (parts.pop() || '').toLowerCase();
  const mods = parts.map((part) => part.toLowerCase());
  const isMac = process.platform === 'darwin';

  return {
    key,
    meta: mods.includes('command') || mods.includes('cmd') || (mods.includes('commandorcontrol') && isMac),
    control: mods.includes('control') || mods.includes('ctrl') || (mods.includes('commandorcontrol') && !isMac),
    alt: mods.includes('alt') || mods.includes('option'),
    shift: mods.includes('shift'),
  };
}

function inputMatches(input, accelerator) {
  const want = parseAccelerator(accelerator);
  if (!want.key) return false;
  if (String(input.key || '').toLowerCase() !== want.key) return false;

  return Boolean(input.meta) === want.meta
    && Boolean(input.control) === want.control
    && Boolean(input.alt) === want.alt
    && Boolean(input.shift) === want.shift;
}

function runShortcutAction(id) {
  switch (id) {
    case 'back': sendCommand('back'); break;
    case 'forward': sendCommand('forward'); break;
    case 'reload': sendCommand('reload'); break;
    case 'zoomIn': sendCommand('zoom:in'); break;
    case 'zoomOut': sendCommand('zoom:out'); break;
    case 'zoomReset': sendCommand('zoom:reset'); break;
    case 'hide': hideAnimated(); break;
    case 'quit': quitting = true; app.quit(); break;
    default: break;
  }
}

function handleShortcutInput(input) {
  for (const action of SHORTCUT_ACTIONS) {
    // 全局快捷键由 globalShortcut 处理，这里只管窗口内的
    if (action.global) continue;
    if (inputMatches(input, shortcuts[action.id])) {
      runShortcutAction(action.id);
      return true;
    }
  }
  return false;
}

/** 外壳和 webview 都要挂：焦点在网页里时，按键只会进 guest 的 webContents */
function attachShortcutKeys(contents) {
  contents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (handleShortcutInput(input)) event.preventDefault();
  });
}

/* ------------------------------------------------------------------ */
/* 窗口                                                                */
/* ------------------------------------------------------------------ */

function createWindow() {
  // 默认停在主屏右上角
  const area = screen.getPrimaryDisplay().workArea;
  const startX = Math.round(area.x + area.width - DEFAULT_WIDTH - SAFE_MARGIN);
  const startY = Math.round(area.y + SAFE_MARGIN);

  win = new BrowserWindow({
    width: DEFAULT_WIDTH,
    height: DEFAULT_HEIGHT,
    x: startX,
    y: startY,
    frame: false,
    transparent: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    // 关掉系统级边缘缩放：macOS 允许直接拖无边框窗口的边缘，会绕过下面的 min/max 限制
    resizable: false,
    movable: true,
    maximizable: false,
    fullscreenable: false,
    show: false,
    title: '广告',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: true,
      spellcheck: false,
    },
  });

  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  attachShortcutKeys(win.webContents);

  win.once('ready-to-show', () => {
    applyAlwaysOnTop();
    win.show();
    win.focus();
    applyAlwaysOnTop();
    syncResizeEdges();
  });

  win.on('show', () => {
    applyAlwaysOnTop();
    refreshTrayMenu();
  });

  win.on('hide', () => {
    cancelBlurHide();
    refreshTrayMenu();
  });

  // 拖动时 moved 会连续触发：防抖后（= 松手）才吸附
  win.on('moved', () => {
    scheduleSyncEdges();
    // 拖动中（鼠标按住）不做任何吸附
    if (dragSession || animating || snapping) return;

    // 收在边缘时被用户拖出来：退出"只露一条"的状态
    if (peeking) {
      peeking = false;
      refreshTrayMenu();
      return;
    }

    clearTimeout(moveTimer);
    moveTimer = setTimeout(() => {
      moveTimer = null;
      snapToNearestCorner();
    }, SNAP_DEBOUNCE);
  });

  // 从最小化恢复后 macOS 会重置窗口层级
  win.on('restore', applyAlwaysOnTop);

  // 失焦即滑出（切到别的窗口就把小窗收干净）
  win.on('blur', () => {
    dragSession = null;
    // 只有摸鱼模式才需要"有人来就收起来"；伪装模式就是一个普通窗口，失焦保持原样
    if (!uiState.hideOnBlur || uiState.mode !== 'moyu' || peeking) return;

    cancelBlurHide();

    // 刚唤出 / 刚滑回时有一小段宽限期。
    // 关键：宽限期内的失焦不能直接丢掉（丢掉就再也不会隐藏了），
    // 推迟到宽限期结束再判断一次。
    const wait = Math.max(BLUR_HIDE_DELAY, suppressHideUntil - Date.now());
    blurTimer = setTimeout(() => {
      blurTimer = null;
      if (!win || win.isDestroyed()) return;
      if (!uiState.hideOnBlur || peeking) return;
      if (win.isMinimized() || !win.isVisible()) return;
      if (win.isFocused()) return;
      hideAnimated();
    }, wait);
  });

  // 点一下露在屏幕上的那一条，就滑回来
  win.on('focus', () => {
    cancelBlurHide();
    if (peeking) revealWindow();
  });

  // 关闭 = 收进屏幕边缘，退出走托盘菜单
  win.on('close', (event) => {
    if (quitting) return;
    event.preventDefault();
    resizeSession = null;
    hideAnimated();
  });

  win.on('closed', () => {
    win = null;
    resizeSession = null;
  });

  // 网页里的 target=_blank / window.open 一律在当前视图内打开
  win.webContents.on('did-attach-webview', (_event, guest) => {
    // webview 挂载后窗口层级会被重置，补一次
    applyAlwaysOnTop();

    guest.setWindowOpenHandler(({ url }) => {
      if (/^https?:\/\//i.test(url)) {
        setImmediate(() => {
          if (!guest.isDestroyed()) guest.loadURL(url);
        });
      }
      return { action: 'deny' };
    });
  });
}

function cancelBlurHide() {
  if (blurTimer) {
    clearTimeout(blurTimer);
    blurTimer = null;
  }
}

/** 窗口被拖到屏幕外时，拉回主屏右上角，避免"窗口找不到" */
function ensureOnScreen() {
  if (!win) return;
  const bounds = win.getBounds();
  const hasVisiblePart = screen.getAllDisplays().some((display) => {
    const area = display.workArea;
    const overlapX = Math.min(bounds.x + bounds.width, area.x + area.width) - Math.max(bounds.x, area.x);
    const overlapY = Math.min(bounds.y + bounds.height, area.y + area.height) - Math.max(bounds.y, area.y);
    return overlapX >= 80 && overlapY >= 60;
  });
  if (hasVisiblePart) return;

  const area = screen.getPrimaryDisplay().workArea;
  win.setBounds({
    x: Math.round(area.x + area.width - bounds.width - 56),
    y: Math.round(area.y + 72),
    width: bounds.width,
    height: bounds.height,
  });
}

function showWindow() {
  if (!win) {
    createWindow();
    return;
  }

  cancelBlurHide();
  clearTimeout(moveTimer);
  moveTimer = null;

  if (peeking) {
    if (win.isMinimized()) win.restore();
    // 不要先 show：缩放淡出收起时窗口是隐藏 + 透明的，先 show 会闪一下
    revealWindow();
    win.focus();
    return;
  }

  ensureOnScreen();
  if (win.isMinimized()) win.restore();
  suppressHideUntil = Date.now() + 700;
  win.setOpacity(1);
  win.show();
  win.focus();
}

function toggleWindow() {
  if (!win) {
    showWindow();
    return;
  }
  // 收边状态下点托盘 = 唤回（可能已经被 hide 了，交给 showWindow 处理）
  if (peeking) {
    showWindow();
    return;
  }
  if (win.isVisible() && !win.isMinimized()) {
    hideAnimated();
  } else {
    showWindow();
  }
}

function setAlwaysOnTop(value) {
  uiState.alwaysOnTop = value;
  applyAlwaysOnTop();
  sendCommand(value ? 'pin:true' : 'pin:false');
  refreshTrayMenu();
}

/** 重新声明窗口层级（macOS 上窗口 show / webview attach 会重置层级） */
function applyAlwaysOnTop() {
  if (!win || win.isDestroyed()) return;
  win.setAlwaysOnTop(uiState.alwaysOnTop, 'floating');
}

/** ＋ 按钮：在默认尺寸 / 放大尺寸之间切换 */
function toggleWindowSize() {
  if (!win) return;
  const bounds = win.getBounds();
  const center = {
    x: bounds.x + Math.round(bounds.width / 2),
    y: bounds.y + Math.round(bounds.height / 2),
  };
  const area = screen.getDisplayNearestPoint(center).workArea;
  const limits = maxSizeFor(area);
  // 接近上限尺寸时，＋ 按钮变成"还原到最小"
  const enlarged = bounds.width >= limits.width * 0.92;

  // 放大目标是"屏幕上能放下的最大等比尺寸"（宽半屏、高可撑满）
  const fitScale = Math.min(limits.width / bounds.width, limits.height / bounds.height);
  const bigWidth = Math.round(bounds.width * fitScale);
  const bigHeight = Math.round(bounds.height * fitScale);

  const targetWidth = enlarged ? DEFAULT_WIDTH : bigWidth;
  const targetHeight = enlarged ? DEFAULT_HEIGHT : bigHeight;

  suppressSnap(400);

  // 屏幕放不下时退化为原地改尺寸，避免算出负值被最小尺寸夹死
  if (area.width < targetWidth + 24 || area.height < targetHeight + 24) {
    win.setSize(targetWidth, targetHeight);
    return;
  }

  win.setBounds({
    x: Math.min(Math.max(bounds.x, area.x + 8), area.x + area.width - targetWidth - 8),
    y: Math.min(Math.max(bounds.y, area.y + 8), area.y + area.height - targetHeight - 8),
    width: targetWidth,
    height: targetHeight,
  });
}

/* ------------------------------------------------------------------ */
/* 可拖拽的边（贴着屏幕的边不能拖，否则会被位置约束顶回去）              */
/* ------------------------------------------------------------------ */

/** 当前窗口可以拖拽缩放的边/角（贴着屏幕的那几条拖了会被顶回去） */
function editableEdges(bounds, area) {
  const limit = SAFE_MARGIN + 6;
  const leftGap = bounds.x - area.x;
  const rightGap = area.x + area.width - (bounds.x + bounds.width);
  const topGap = bounds.y - area.y;
  const bottomGap = area.y + area.height - (bounds.y + bounds.height);

  const edges = [];
  if (leftGap > limit) edges.push('w');
  if (rightGap > limit) edges.push('e');
  if (topGap > limit) edges.push('n');
  if (bottomGap > limit) edges.push('s');

  const list = edges.slice();
  if (edges.includes('n') && edges.includes('w')) list.push('nw');
  if (edges.includes('n') && edges.includes('e')) list.push('ne');
  if (edges.includes('s') && edges.includes('w')) list.push('sw');
  if (edges.includes('s') && edges.includes('e')) list.push('se');
  return list;
}

function syncResizeEdges() {
  if (!win || win.isDestroyed()) return;
  const bounds = win.getBounds();
  const area = displayFor(bounds).workArea;
  sendCommand('edges:' + editableEdges(bounds, area).join(','));
}

let syncEdgesTimer = null;
function scheduleSyncEdges() {
  clearTimeout(syncEdgesTimer);
  syncEdgesTimer = setTimeout(() => {
    syncEdgesTimer = null;
    syncResizeEdges();
  }, 120);
}

/* ------------------------------------------------------------------ */
/* 动画                                                                */
/* ------------------------------------------------------------------ */

/** 自己补间：Electron 的 setBounds(bounds, true) 在透明无边框窗口上不生效 */
function animateBounds(target, duration = ANIM_DURATION, fromBounds = null) {
  if (!win || win.isDestroyed()) return;

  clearInterval(animTimer);
  animating = true;

  // 显式指定起点，避免 show() 之后 getBounds 返回被系统调整过的值，导致展开时先弹一下
  const from = fromBounds || win.getBounds();
  const start = Date.now();

  animTimer = setInterval(() => {
    if (!win || win.isDestroyed()) {
      clearInterval(animTimer);
      animTimer = null;
      animating = false;
      return;
    }

    const t = Math.min(1, (Date.now() - start) / duration);
    // easeOutCubic，接近系统窗口吸附的手感
    const k = 1 - Math.pow(1 - t, 3);

    if (t >= 1) {
      win.setBounds({
        x: Math.round(target.x),
        y: Math.round(target.y),
        width: Math.round(target.width),
        height: Math.round(target.height),
      });
      clearInterval(animTimer);
      animTimer = null;
      animating = false;
      return;
    }

    win.setBounds({
      x: Math.round(from.x + (target.x - from.x) * k),
      y: Math.round(from.y + (target.y - from.y) * k),
      width: Math.round(from.width + (target.width - from.width) * k),
      height: Math.round(from.height + (target.height - from.height) * k),
    });
  }, ANIM_FRAME);
}

/** 透明度淡入：展开时用它盖住尺寸重排带来的闪烁 */
function fadeIn(duration = ANIM_DURATION) {
  if (!win || win.isDestroyed()) return;

  clearInterval(fadeTimer);
  const t0 = Date.now();

  fadeTimer = setInterval(() => {
    if (!win || win.isDestroyed()) {
      clearInterval(fadeTimer);
      fadeTimer = null;
      return;
    }
    const t = Math.min(1, (Date.now() - t0) / duration);
    win.setOpacity(t);
    if (t >= 1) {
      clearInterval(fadeTimer);
      fadeTimer = null;
      win.setOpacity(1);
    }
  }, 16);
}

/* ------------------------------------------------------------------ */
/* 四角吸附                                                            */
/* ------------------------------------------------------------------ */

function displayFor(bounds) {
  return screen.getDisplayNearestPoint({
    x: bounds.x + Math.round(bounds.width / 2),
    y: bounds.y + Math.round(bounds.height / 2),
  });
}

function displayAreaFor(bounds) {
  return displayFor(bounds).workArea;
}

/** 松手后磁吸到最近的屏幕角落，保留安全边距 */
function snapToNearestCorner() {
  if (!win || animating || snapping || resizeSession || peeking) return;

  const bounds = win.getBounds();
  const area = displayAreaFor(bounds);

  // 6px 阴影边距补偿：SAFE_MARGIN 是"看得见"的边距
  const left = area.x + SAFE_MARGIN;
  const top = area.y + SAFE_MARGIN;
  const right = area.x + area.width - bounds.width - SAFE_MARGIN;
  const bottom = area.y + area.height - bounds.height - SAFE_MARGIN;

  const corners = [
    { x: left, y: top },
    { x: right, y: top },
    { x: left, y: bottom },
    { x: right, y: bottom },
  ];

  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;

  let best = corners[0];
  let bestDistance = Infinity;
  for (const corner of corners) {
    const dx = corner.x + bounds.width / 2 - centerX;
    const dy = corner.y + bounds.height / 2 - centerY;
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = corner;
    }
  }

  const x = Math.round(best.x);
  const y = Math.round(best.y);
  if (x === bounds.x && y === bounds.y) return;

  snapping = true;
  animateBounds({ x, y, width: bounds.width, height: bounds.height });
  setTimeout(() => {
    snapping = false;
  }, ANIM_DURATION + 120);
}

/** 程序化改尺寸/位置时，先屏蔽一次吸附 */
function suppressSnap(ms = 200) {
  snapping = true;
  setTimeout(() => {
    snapping = false;
  }, ms);
}

/* ------------------------------------------------------------------ */
/* 滑出隐藏（只露 10%，不销毁）                                        */
/* ------------------------------------------------------------------ */

/** 选最近的边（折叠方向） */
function hideSideFor(bounds, area) {
  const gaps = [
    ['left', bounds.x - area.x],
    ['right', area.x + area.width - (bounds.x + bounds.width)],
    ['top', bounds.y - area.y],
    ['bottom', area.y + area.height - (bounds.y + bounds.height)],
  ];
  gaps.sort((a, b) => a[1] - b[1]);
  return gaps[0][0];
}

/** 朝 Dock 那一侧折叠（压成一条 2px 的边） */
function foldBounds(bounds, area, side) {
  const thin = 2;
  if (side === 'bottom') {
    return { x: bounds.x, y: area.y + area.height - thin, width: bounds.width, height: thin };
  }
  if (side === 'top') {
    return { x: bounds.x, y: area.y, width: bounds.width, height: thin };
  }
  if (side === 'right') {
    return { x: area.x + area.width - thin, y: bounds.y, width: thin, height: bounds.height };
  }
  return { x: area.x, y: bounds.y, width: thin, height: bounds.height };
}

/** 收起后贴在边缘的小把手 */
function ensureHandleWindow() {
  if (handleWin && !handleWin.isDestroyed()) return handleWin;

  handleWin = new BrowserWindow({
    width: HANDLE_LONG,
    height: HANDLE_SHORT,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    webPreferences: {
      preload: path.join(__dirname, 'handle-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  handleWin.setAlwaysOnTop(true, 'floating');
  handleWin.loadFile(path.join(__dirname, 'src', 'handle.html'), { query: { side: 'bottom' } });
  handleWin.on('closed', () => {
    handleWin = null;
  });

  return handleWin;
}

function showHandle(side, area, windowBounds) {
  const handle = ensureHandleWindow();
  const horizontal = side === 'bottom' || side === 'top';
  const width = horizontal ? HANDLE_LONG : HANDLE_SHORT;
  const height = horizontal ? HANDLE_SHORT : HANDLE_LONG;

  let x;
  let y;
  if (horizontal) {
    x = Math.round(windowBounds.x + windowBounds.width / 2 - width / 2);
    y = side === 'bottom' ? area.y + area.height - height : area.y;
  } else {
    x = side === 'right' ? area.x + area.width - width : area.x;
    y = Math.round(windowBounds.y + windowBounds.height / 2 - height / 2);
  }

  // 别飘出屏幕
  x = Math.min(Math.max(x, area.x), area.x + area.width - width);
  y = Math.min(Math.max(y, area.y), area.y + area.height - height);

  handle.setBounds({ x, y, width, height });

  const reveal = () => {
    if (!peeking) return;
    handle.webContents.send('handle:side', side);
    handle.showInactive();
  };

  if (handle.webContents.isLoading()) {
    handle.webContents.once('did-finish-load', reveal);
  } else {
    reveal();
  }
}

function hideHandle() {
  if (handleWin && !handleWin.isDestroyed() && handleWin.isVisible()) handleWin.hide();
}

/** 失焦 / 点 ✕ / 托盘隐藏：滑出到屏幕边缘外；没有 Dock 的一侧保留 5% 便于点回 */
function hideAnimated() {
  if (!win || win.isDestroyed() || !win.isVisible() || peeking) return;

  const bounds = win.getBounds();
  const area = displayFor(bounds).workArea;
  const side = hideSideFor(bounds, area);

  peekFrom = bounds;
  peekFolded = foldBounds(bounds, area, side);
  peeking = true;
  win.setOpacity(1);

  clearTimeout(moveTimer);
  moveTimer = null;
  suppressSnap(ANIM_DURATION + 400);
  clearTimeout(foldTimer);

  // 朝最近的边压扁折叠，把手跟着折叠一起淡入
  showHandle(side, area, bounds);
  animateBounds(peekFolded);
  foldTimer = setTimeout(() => {
    foldTimer = null;
    if (!win || win.isDestroyed() || !peeking) return;
    win.hide();
  }, ANIM_DURATION + 80);

  refreshTrayMenu();
}

/** 滑回屏幕内 */
function revealWindow() {
  if (!win || !peeking) return;

  clearTimeout(foldTimer);
  foldTimer = null;

  const target = peekFrom || win.getBounds();
  peeking = false;
  suppressHideUntil = Date.now() + 500;
  suppressSnap(ANIM_DURATION + 400);

  hideHandle();

  // 直接把尺寸设成目标大小（只让位置从折叠处滑出），避免尺寸动画导致网页重排闪烁
  const folded = peekFolded || win.getBounds();
  const startFrame = {
    x: folded.x,
    y: folded.y,
    width: target.width,
    height: target.height,
  };

  win.setOpacity(0);
  win.setBounds(startFrame);
  if (!win.isVisible()) win.show();
  fadeIn(ANIM_DURATION);
  animateBounds(target, ANIM_DURATION, startFrame);

  // 焦点放到动画结束再拿，避免动画中途重绘
  setTimeout(() => {
    if (win && !win.isDestroyed()) win.focus();
  }, ANIM_DURATION);

  refreshTrayMenu();
}

/* ------------------------------------------------------------------ */
/* 托盘                                                                */
/* ------------------------------------------------------------------ */

function trayIcon() {
  const file = process.platform === 'darwin' ? 'trayTemplate.png' : 'tray.png';
  const image = nativeImage.createFromPath(path.join(__dirname, 'assets', file));
  if (process.platform === 'darwin') image.setTemplateImage(true);
  return image;
}

function createTray() {
  tray = new Tray(trayIcon());
  tray.setToolTip('广告');
  refreshTrayMenu();

  // 左键单击唤回窗口（不挂 setContextMenu，否则 macOS 左键只会弹菜单）
  tray.on('click', () => toggleWindow());
  // 右键才出菜单
  tray.on('right-click', () => {
    if (trayMenu) tray.popUpContextMenu(trayMenu);
  });
}

function refreshTrayMenu() {
  if (!tray) return;
  const visible = Boolean(win && win.isVisible() && !win.isMinimized() && !peeking);

  trayMenu = Menu.buildFromTemplate([
    { label: visible ? '隐藏窗口' : '显示窗口', click: () => toggleWindow() },
    { type: 'separator' },
    {
      label: '伪装模式',
      type: 'radio',
      checked: uiState.mode === 'ad',
      click: () => sendCommand('mode:ad'),
    },
    {
      label: '摸鱼模式',
      type: 'radio',
      checked: uiState.mode === 'moyu',
      click: () => sendCommand('mode:moyu'),
    },
    { type: 'separator' },
    {
      label: '伪装样式',
      submenu: SKINS.map((skin) => ({
        label: skin.name,
        type: 'radio',
        checked: uiState.skin === skin.id,
        click: () => setSkin(skin.id),
      })),
    },
    { type: 'separator' },
    {
      label: '窗口置顶',
      type: 'checkbox',
      checked: uiState.alwaysOnTop,
      click: (item) => setAlwaysOnTop(item.checked),
    },
    {
      label: '摸鱼模式失焦自动隐藏',
      type: 'checkbox',
      checked: uiState.hideOnBlur,
      click: (item) => {
        uiState.hideOnBlur = item.checked;
        if (!item.checked) cancelBlurHide();
        refreshTrayMenu();
      },
    },
    {
      label: '快捷键',
      submenu: [
        { label: '设置…', click: openSettings },
        { type: 'separator' },
        ...SHORTCUT_ACTIONS.map((action) => ({
          label: action.label,
          accelerator: shortcuts[action.id],
          enabled: false,
          registerAccelerator: false,
        })),
      ],
    },
    { label: '刷新网页', click: () => sendCommand('reload') },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        quitting = true;
        app.quit();
      },
    },
  ]);
}

function sendCommand(cmd) {
  if (win && !win.isDestroyed()) win.webContents.send('app:command', cmd);
}

/* ------------------------------------------------------------------ */
/* 应用菜单 / 权限                                                      */
/* ------------------------------------------------------------------ */

let settingsWin = null;

function openSettings() {
  if (settingsWin && !settingsWin.isDestroyed()) {
    settingsWin.show();
    settingsWin.focus();
    return;
  }

  settingsWin = new BrowserWindow({
    width: 440,
    height: 620,
    resizable: false,
    minimizable: false,
    maximizable: false,
    title: 'Chameleon 设置',
    backgroundColor: '#15171b',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'settings-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  settingsWin.loadFile(path.join(__dirname, 'src', 'settings.html'));
  settingsWin.once('ready-to-show', () => settingsWin.show());
  settingsWin.on('closed', () => {
    settingsWin = null;
  });
}

function buildAppMenu() {
  if (process.platform !== 'darwin') {
    // 无边框窗口不需要菜单栏
    Menu.setApplicationMenu(null);
    return;
  }
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: app.name,
        submenu: [
          { role: 'about' },
          { type: 'separator' },
          { label: '隐藏窗口', click: () => hideAnimated() },
          { type: 'separator' },
          { label: '退出', click: () => { quitting = true; app.quit(); } },
        ],
      },
      { role: 'editMenu' },
      {
        label: '视图',
        submenu: [
          { label: '后退', click: () => sendCommand('back') },
          { label: '前进', click: () => sendCommand('forward') },
          { label: '刷新网页', click: () => sendCommand('reload') },
          { type: 'separator' },
          { label: `切换模式（全局 ${shortcutLabel(modeShortcut)}）`, click: () => sendCommand('mode:toggle') },
          { label: '缩小网页', click: () => sendCommand('zoom:out') },
          { label: '放大网页', click: () => sendCommand('zoom:in') },
          { label: '缩放重置', click: () => sendCommand('zoom:reset') },
        ],
      },
      { role: 'windowMenu' },
    ]),
  );
}

function grantPermissions() {
  // 让网页能播视频、进全屏、用剪贴板
  const allowed = new Set([
    'media', 'fullscreen', 'clipboard-sanitized-write', 'pointerLock',
    'background-sync', 'idle-detection',
  ]);
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(allowed.has(permission));
  });
}

/* ------------------------------------------------------------------ */
/* IPC                                                                 */
/* ------------------------------------------------------------------ */

function registerIpc() {
  // 自绘拖动：按下 / 移动 / 松开
  ipcMain.on('win:drag-start', (_event, payload) => {
    if (!win || !payload) return;
    clearTimeout(moveTimer);
    moveTimer = null;
    dragSession = {
      bounds: win.getBounds(),
      startX: Number(payload.screenX) || 0,
      startY: Number(payload.screenY) || 0,
    };
  });

  ipcMain.on('win:drag-move', (_event, payload) => {
    if (!win || !dragSession || !payload) return;
    const x = Math.round(dragSession.bounds.x + ((Number(payload.screenX) || 0) - dragSession.startX));
    const y = Math.round(dragSession.bounds.y + ((Number(payload.screenY) || 0) - dragSession.startY));
    win.setBounds({ x, y, width: dragSession.bounds.width, height: dragSession.bounds.height });
  });

  ipcMain.on('win:drag-end', () => {
    if (!dragSession) return;
    dragSession = null;
    // 松手才吸附
    snapToNearestCorner();
  });

  ipcMain.on('win:minimize', () => win && win.minimize());
  ipcMain.on('win:hide', () => hideAnimated());
  ipcMain.on('win:toggle-size', () => toggleWindowSize());

  // 标题栏 ✕ 直接退出应用
  ipcMain.on('app:quit', () => {
    quitting = true;
    app.quit();
  });

  ipcMain.handle('clipboard:read', () => clipboard.readText());

  // 伪装皮：读上次选择 / 写入新选择
  ipcMain.on('settings:get-skin', (event) => {
    event.returnValue = uiState.skin;
  });

  ipcMain.on('settings:set-skin', (_event, id) => {
    if (typeof id !== 'string' || !SKINS.some((item) => item.id === id)) return;
    uiState.skin = id;
    persistSettings();
    refreshTrayMenu();
  });

  // 点击边缘把手：展开窗口
  ipcMain.on('handle:restore', (event) => {
    if (!handleWin || handleWin.isDestroyed() || event.sender !== handleWin.webContents) return;
    revealWindow();
  });

  ipcMain.handle('shortcuts:get', () => ({
    actions: SHORTCUT_ACTIONS.map(({ id, label }) => ({ id, label })),
    values: { ...shortcuts },
  }));

  ipcMain.handle('shortcuts:set', (_event, payload) => {
    const { id, accelerator } = payload || {};
    const action = SHORTCUT_ACTIONS.find((item) => item.id === id);
    if (!action) return { ok: false, reason: '未知的快捷键' };
    if (!accelerator) return { ok: false, reason: '无效的快捷键' };

    const parsed = parseAccelerator(accelerator);
    const hasModifier = parsed.meta || parsed.control || parsed.alt || parsed.shift;
    const isFunctionKey = /^f\d{1,2}$/.test(parsed.key);
    if (!hasModifier && !isFunctionKey) {
      return { ok: false, reason: '普通按键需要配合 ⌘ / ⌃ / ⌥ / ⇧ 使用' };
    }

    const duplicated = SHORTCUT_ACTIONS.find(
      (item) => item.id !== id && shortcuts[item.id] === accelerator,
    );
    if (duplicated) return { ok: false, reason: `已被「${duplicated.label}」占用` };

    // 全局快捷键要先确认系统能注册（整组重新注册，失败就回滚）
    if (action.global) {
      const previous = shortcuts[id];
      shortcuts[id] = accelerator;
      registerGlobalShortcuts();

      const applied = registeredGlobalShortcuts.some(
        (item) => item.actionId === id && item.accelerator === accelerator,
      );
      if (!applied) {
        shortcuts[id] = previous;
        registerGlobalShortcuts();
        return { ok: false, reason: '被其他程序占用' };
      }
    }

    shortcuts[id] = accelerator;
    persistSettings();
    refreshTrayMenu();
    return { ok: true };
  });

  ipcMain.handle('shortcuts:reset', () => {
    shortcuts = { ...DEFAULT_SHORTCUTS };
    registerGlobalShortcuts();
    persistSettings();
    refreshTrayMenu();
    return { ok: true, values: { ...shortcuts } };
  });

  ipcMain.handle('settings:close', () => {
    if (settingsWin && !settingsWin.isDestroyed()) settingsWin.close();
    return { ok: true };
  });

  ipcMain.on('state:report', (_event, state) => {
    if (!state) return;

    const wasMoyu = uiState.mode === 'moyu';
    if (state.mode === 'ad' || state.mode === 'moyu') uiState.mode = state.mode;
    if (typeof state.alwaysOnTop === 'boolean') uiState.alwaysOnTop = state.alwaysOnTop;

    // 从摸鱼切回伪装：如果窗口正收在边缘，直接展开
    if (wasMoyu && uiState.mode === 'ad' && peeking) revealWindow();

    refreshTrayMenu();
  });

  // 自定义缩放（透明无边框窗口在部分系统上原生缩放不可用）
  ipcMain.on('win:resize-begin', (_event, payload) => {
    if (!win || !payload) return;
    // 折叠 / 展开动画期间不进入缩放，否则会按折叠后的尺寸算比例把窗口拉变形
    if (animating || peeking) return;

    const bounds = win.getBounds();
    const display = displayFor(bounds);
    const edge = String(payload.edge || '');

    // 贴着屏幕的边不能拖，否则会被位置约束顶回去
    if (!editableEdges(bounds, display.workArea).includes(edge)) return;

    resizeSession = {
      edge,
      bounds,
      startX: Number(payload.screenX) || 0,
      startY: Number(payload.screenY) || 0,
      area: display.workArea,
    };
    suppressSnap(60000);
  });

  ipcMain.on('win:resize-move', (_event, payload) => {
    if (!win || !resizeSession || !payload) return;

    const { edge, bounds, startX, startY, area } = resizeSession;
    const dx = (Number(payload.screenX) || 0) - startX;
    const dy = (Number(payload.screenY) || 0) - startY;
    if (!edge) return;

    const limits = maxSizeFor(area);

    let x = bounds.x;
    let y = bounds.y;
    let width = bounds.width;
    let height = bounds.height;

    if (edge.includes('e')) width = bounds.width + dx;
    if (edge.includes('w')) {
      width = bounds.width - dx;
      x = bounds.x + dx;
    }
    if (edge.includes('s')) height = bounds.height + dy;
    if (edge.includes('n')) {
      height = bounds.height - dy;
      y = bounds.y + dy;
    }

    // 下限：固定被拖的对边
    if (width < MIN_WIDTH) {
      if (edge.includes('w')) x = bounds.x + bounds.width - MIN_WIDTH;
      width = MIN_WIDTH;
    }
    if (height < MIN_HEIGHT) {
      if (edge.includes('n')) y = bounds.y + bounds.height - MIN_HEIGHT;
      height = MIN_HEIGHT;
    }

    // 上限：宽度不超过屏幕一半，高度不超过可用高度
    if (width > limits.width) {
      if (edge.includes('w')) x = bounds.x + bounds.width - limits.width;
      width = limits.width;
    }
    if (height > limits.height) {
      if (edge.includes('n')) y = bounds.y + bounds.height - limits.height;
      height = limits.height;
    }

    // 别把窗口推到屏幕外
    x = Math.min(Math.max(x, area.x), area.x + area.width - width);
    y = Math.min(Math.max(y, area.y), area.y + area.height - height);

    win.setBounds({
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height),
    });
  });

  ipcMain.on('win:resize-end', () => {
    resizeSession = null;
    scheduleSyncEdges();
    setTimeout(() => {
      snapping = false;
    }, 150);
  });
}

/* ------------------------------------------------------------------ */
/* 生命周期                                                            */
/* ------------------------------------------------------------------ */

app.on('before-quit', () => {
  quitting = true;
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('activate', () => {
  showWindow();
});

// 窗口只是收在屏幕边缘，不能让 app 退出
app.on('window-all-closed', () => {});
