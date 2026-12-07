'use strict';

const list = document.getElementById('list');
const resetBtn = document.getElementById('reset');
const doneBtn = document.getElementById('done');
const hint = document.getElementById('hint');

let hintTimer = 0;
function showHint(message) {
  hint.textContent = message;
  hint.classList.add('show');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => hint.classList.remove('show'), 2600);
}

const IS_MAC = navigator.platform.toLowerCase().includes('mac');

let actions = [];
let values = {};
let recordingId = null;

function keyLabel(accelerator) {
  if (!accelerator) return '未设置';
  const parts = String(accelerator).split('+');
  return parts
    .map((part) => {
      if (part === 'CommandOrControl') return IS_MAC ? '⌘' : 'Ctrl';
      if (part === 'Command') return '⌘';
      if (part === 'Control') return IS_MAC ? '⌃' : 'Ctrl';
      if (part === 'Alt') return IS_MAC ? '⌥' : 'Alt';
      if (part === 'Shift') return IS_MAC ? '⇧' : 'Shift';
      if (part === 'Space') return 'Space';
      return part;
    })
    .join(IS_MAC ? '' : '+');
}

function render() {
  list.innerHTML = '';

  for (const action of actions) {
    const li = document.createElement('li');
    li.className = 'row';
    if (recordingId === action.id) li.classList.add('recording');

    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = action.label;

    const btn = document.createElement('button');
    btn.className = 'key';
    btn.type = 'button';
    btn.textContent = recordingId === action.id ? '按下新快捷键' : keyLabel(values[action.id]);
    btn.addEventListener('click', () => {
      recordingId = action.id;
      render();
    });

    li.append(name, btn);
    list.append(li);
  }
}

/** 把 KeyboardEvent 转成 Electron accelerator；只按修饰键时返回 null */
function toAccelerator(event) {
  if (['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) return null;

  const parts = [];
  if (event.metaKey) parts.push('Command');
  if (event.ctrlKey) parts.push('Control');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey) parts.push('Shift');

  const key = String(event.key || '');
  if (key === ' ') parts.push('Space');
  else if (key.length === 1) parts.push(key.toUpperCase());
  else parts.push(key);

  // 功能键可以单独使用；普通字母/数字必须带修饰键，否则会吃掉网页里的正常输入
  const isFunctionKey = /^F\d{1,2}$/i.test(key);
  if (parts.length < 2 && !isFunctionKey) return null;
  return parts.join('+');
}

document.addEventListener('keydown', async (event) => {
  if (!recordingId) return;
  event.preventDefault();
  event.stopPropagation();

  if (event.key === 'Escape') {
    recordingId = null;
    render();
    return;
  }

  const accelerator = toAccelerator(event);
  if (!accelerator) return;

  const target = recordingId;
  const res = await window.settingsApi.set(target, accelerator);
  if (!res || !res.ok) {
    showHint(res && res.reason ? res.reason : '这个快捷键不可用');
    return;
  }

  values[target] = accelerator;
  recordingId = null;
  render();
});

resetBtn.addEventListener('click', async () => {
  const res = await window.settingsApi.reset();
  if (res && res.ok) {
    values = res.values;
    recordingId = null;
    render();
  }
});

doneBtn.addEventListener('click', () => window.settingsApi.close());

(async () => {
  const data = await window.settingsApi.get();
  actions = data.actions || [];
  values = data.values || {};
  render();
})();
