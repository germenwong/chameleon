'use strict';

/**
 * 从 build/*.svg 生成所有图标资源。
 * 用 Chrome headless 渲染（保证 SVG 的渐变 / 圆角 / 抗锯齿效果一致）。
 */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const CHROME = process.env.CHROME_PATH || (process.platform === 'darwin'
  ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  : 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe');

const root = path.join(__dirname, '..');
const buildDir = path.join(root, 'build');
const assetsDir = path.join(root, 'assets');

function render(svgFile, size, outFile, color) {
  let svg = fs.readFileSync(svgFile, 'utf8');
  if (color) svg = svg.split('#000').join(color);

  // 让它铺满截图窗口：否则浏览器会按 SVG 自身的 width/height + 页面 8px margin 渲染，
  // 小尺寸（16px）时内容会被裁到只剩左上角
  svg = svg.replace(/width="[^"]*"/, 'width="100%"').replace(/height="[^"]*"/, 'height="100%"');

  const tmp = path.join(os.tmpdir(), `chameleon-icon-${size}-${process.pid}.svg`);
  fs.writeFileSync(tmp, svg);

  execFileSync(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--default-background-color=00000000',
    `--window-size=${size},${size}`,
    `--screenshot=${outFile}`,
    `file://${tmp}`,
  ], { stdio: 'ignore' });

  fs.unlinkSync(tmp);
  console.log(`generated ${path.relative(root, outFile)} (${size}x${size})`);
}

// 应用图标（打包用，electron-builder 自动转 icns / ico）
render(path.join(buildDir, 'icon.svg'), 1024, path.join(buildDir, 'icon.png'));
render(path.join(buildDir, 'icon.svg'), 512, path.join(assetsDir, 'icon.png'));

// 托盘：macOS 用 template（黑色 + alpha），Windows/Linux 用绿色
render(path.join(buildDir, 'tray.svg'), 16, path.join(assetsDir, 'trayTemplate.png'));
render(path.join(buildDir, 'tray.svg'), 32, path.join(assetsDir, 'trayTemplate@2x.png'));
render(path.join(buildDir, 'tray.svg'), 32, path.join(assetsDir, 'tray.png'), '#35c97e');
