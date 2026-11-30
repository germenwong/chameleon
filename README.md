# Chameleon

把任意网页变成一个**能伪装成其他应用**的桌面小窗。

平时它就是一条终端日志、一块构建看板、一张 Excel 报表；想摸鱼时点一下标题栏，同一个窗口里放的就是你真正想看的网页。

![终端皮肤](docs/images/skin-terminal.png)

## 特性

- **伪装皮**：内置 7 套 —— 终端日志、构建流水线、代码评审、数据看板、报表表格、需求文档、会员促销。全部本地渲染，不加载任何外部资源，切换时不重载网页。
- **摸鱼模式**：一键切到网页本体，支持抖音 / B站 / YouTube 等网页版，桌面 UA + 自动缩放，小窗也能显示桌面版布局。
- **贴边折叠**：窗口失焦后朝最近的一条边压扁收起，只留一个边缘小把手；点一下把手或托盘图标就能展开。
- **托盘常驻**：左键唤回窗口，右键菜单里切换伪装皮、伪装/摸鱼模式、置顶、失焦自动隐藏。
- **全局快捷键**：`F10` 在伪装与摸鱼之间切换（被占用时依次降级到 `F9`、`⌘⇧M`）。
- **自由缩放**：宽度限制在 390px 到半个屏幕之间，高度最多到屏幕可用高度；贴着屏幕的边不会响应拖拽，避免和贴边冲突。
- **轻量**：没有第三方运行时依赖，主进程就是一个 `main.js`。

## 截图

| 起始页（摸鱼模式） | 数据看板皮肤 |
| --- | --- |
| ![起始页](docs/images/home.png) | ![数据看板](docs/images/skin-dashboard.png) |

## 快速开始

需要 Node.js 20 及以上。

```bash
git clone https://github.com/germenwong/chameleon.git
cd chameleon
npm install
npm start
```

启动后默认是「会员促销」伪装皮，点标题栏的小龙图标切到摸鱼模式，粘贴链接或点快捷入口加载网页。

## 打包

各平台在自己的机器上打（不做交叉编译）：

```bash
npm run dist:mac     # 产物在 release/mac
npm run dist:win     # 产物在 release/win（需要 Windows）
npm run dist:linux   # 产物在 release/linux（需要 Linux）
```

产物包含安装包与免安装压缩包。图标资源由 `npm run icons` 从 `build/icon.svg`、`build/tray.svg` 生成。

### macOS 未签名说明

仓库里的构建没有做代码签名和公证，直接打开会被 Gatekeeper 拦截（提示"无法打开"或"已损坏"）。两种处理方式：

1. 右键点击 `Chameleon.app` → 打开 → 再次确认
2. 或者执行一次：
   ```bash
   xattr -dr com.apple.quarantine /Applications/Chameleon.app
   ```

## 快捷键

| 快捷键 | 作用 |
| --- | --- |
| `F10` / `F9` / `⌘⇧M` | 切换 伪装 / 摸鱼（系统级，焦点在网页里也生效） |
| `⌘[` / `⌘]` | 网页后退 / 前进 |
| `⌘R` | 刷新网页 |
| `⌘+` / `⌘-` / `⌘0` | 网页缩放 |

## 自定义伪装皮

所有皮都在 `src/skins.js` 里，一个皮就是一个对象：

```js
{
  id: 'terminal',
  name: '终端日志',        // 托盘菜单里显示的名字
  brand: 'zsh',           // 标题栏左侧文案
  accent: '#57c98a',      // 标题栏圆点颜色
  css: `...`,             // 作用域样式，建议用 .skin-xxx 前缀
  html: `...`,            // 内容结构
}
```

往里加一项就会自动出现在托盘菜单里，选择会写进 `~/Library/Application Support/Chameleon/settings.json`。皮的内容按当前窗口自适应铺满（字号用 `clamp(px, vw, px)`），所以切换皮不会改变窗口尺寸。

## 目录结构

```
main.js              主进程：窗口 / 吸附折叠 / 托盘 / 快捷键 / 设置
preload.js           外壳预加载：暴露给渲染进程的 IPC
handle-preload.js    边缘把手窗口的预加载
src/index.html       窗口外壳结构
src/renderer.js      外壳交互：皮肤切换、模式切换、缩放、拖拽
src/skins.js         伪装皮定义（主进程与渲染进程共用）
src/styles.css       外壳样式
src/handle.*         折叠后的小把手
build/               logo 与托盘图标的 SVG 源文件
scripts/gen-icons.js 从 SVG 生成 PNG（依赖本机 Chrome）
```

## 免责声明

本项目仅为个人学习与桌面工具开发的实践，请遵守所在公司的设备与网络使用规定。内置网页的版权归各站点所有，本工具不提供任何内容源。

## License

[MIT](LICENSE)
