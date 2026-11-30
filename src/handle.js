'use strict';

const el = document.getElementById('handle');

function applySide(side) {
  document.body.className = ['top', 'bottom', 'left', 'right'].includes(side) ? side : 'bottom';
}

/** 每次出现都从"略微缩小 + 透明"淡入，和折叠动画同步 */
function pop() {
  // 先回到透明，保证窗口显示的瞬间看到的是淡入而不是"先闪一下"
  el.style.opacity = '0';
  if (!el.animate) {
    el.style.opacity = '1';
    return;
  }
  el.animate(
    [
      { opacity: 0, transform: 'scale(0.86)' },
      { opacity: 1, transform: 'scale(1)' },
    ],
    { duration: 220, easing: 'ease-out', fill: 'forwards' },
  );
}

applySide(new URLSearchParams(location.search).get('side'));

el.addEventListener('click', () => window.handleApi.restore());

window.handleApi.onSide((side) => {
  applySide(side);
  pop();
});

// 首次挂载也播一次
pop();
