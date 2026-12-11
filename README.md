<p align="center">
  <img src="docs/images/logo.png" width="132" alt="Chameleon" />
</p>

<h1 align="center">Chameleon</h1>

<p align="center">把任意网页伪装成终端日志、构建看板或 Excel 报表的桌面小窗</p>

<p align="center">
  <a href="https://github.com/germenwong/chameleon/releases/latest">
    <img src="https://img.shields.io/badge/下载-macOS%20(Apple%20Silicon)-2ea44f?style=for-the-badge&logo=apple&logoColor=white" alt="下载 macOS 版" />
  </a>
</p>

![Chameleon 悬浮窗](docs/images/desktop.png)

---

## 它是什么

一个常驻桌面的小窗。表面上它是一段滚动中的 Gradle 日志、一块构建流水线看板、一张营收报表；点一下标题栏的小龙图标，同一个窗口里放的就是你真正想看的网页。

伪装和网页是**同一个窗口**的两种状态：切换时不会重载网页，视频进度、登录状态都保留。

## 特性

- **7 套伪装皮**：会员促销、终端日志、构建流水线、代码评审、数据看板、报表表格、需求文档。全部本地渲染，不请求任何外部资源。
- **假得比较细**：标题栏文案和圆点颜色跟着皮变（穿帮点就在这），窗口比例、粘贴入口都按皮的场景调整。
- **摸鱼模式**：一键切到网页本体，桌面 UA + 自动缩放，抖音 / B站 / YouTube 的桌面版布局都能塞进小窗。
- **贴边折叠**：摸鱼模式下失焦自动朝最近的边收起成小把手（伪装模式不受影响，切回伪装时也会自动展开）；点把手或托盘图标即可展开。
- **切换网页**：标题栏最左边的房子按钮可以随时退回起始页，重新粘贴链接或点快捷入口，不用重启应用。
- **托盘常驻**：左键唤回，右键菜单里可以切换伪装样式、伪装/摸鱼模式、窗口置顶、失焦自动隐藏，以及刷新网页。
- **自由缩放**：宽度 390px 起、最多半个屏幕，高度最多到屏幕可用高度；贴着屏幕的那几条边不响应拖拽，避免和贴边冲突。
- **零运行时依赖**：主进程就是一个 `main.js`，没有第三方 npm 包。

## 截图

| 摸鱼模式：抖音 | 伪装模式：数据看板 |
| --- | --- |
| ![摸鱼模式](docs/images/moyu.png) | ![数据看板](docs/images/skin-dashboard.png) |

起始页：粘贴链接，或点下面的快捷入口

![起始页](docs/images/home.png)

## 快速开始

**只想用**：到 [Releases](https://github.com/germenwong/chameleon/releases/latest) 下载 macOS 安装包（目前只提供 Apple Silicon 版本），双击 dmg 拖进 Applications 即可。

**想改代码**：需要 Node.js 20 及以上。

```bash
git clone https://github.com/germenwong/chameleon.git
cd chameleon
npm install
npm start
```

启动后默认是「会员促销」伪装皮，点标题栏的小龙图标切到摸鱼模式，粘贴链接或点快捷入口加载网页。

## 打包

各平台在自己的机器上打（不做交叉编译），产物按平台分目录：

```bash
npm run dist:mac     # release/mac/
npm run dist:win     # release/win/   （需要 Windows）
npm run dist:linux   # release/linux/ （需要 Linux）
```

默认打包当前机器架构。改过 `build/icon.svg` 或 `build/tray.svg` 之后先跑一次 `npm run icons` 重新生成 PNG。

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
| `⌘⇧M`（可改） | 切换 伪装 / 摸鱼。托盘菜单「快捷键 → 设置…」里可自定义 |
| `F2`（可改） | 折叠 / 展开窗口（全局，随时一键收起） |
| `⌘[` / `⌘]` | 网页后退 / 前进 |
| `⌘R` | 刷新网页 |
| `⌘-` / `⌘=` / `⌘0` | 网页缩小 / 放大 / 重置 |
| `⌘W` | 收起窗口 |
| `⌘Q` | 退出 |

网页快捷键通过应用菜单注册，需要窗口处于前台。

## 自定义伪装皮

所有皮都在 `src/skins.js`，一个皮就是一个对象：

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

往里加一项就会自动出现在托盘菜单里，选择会写进 `~/Library/Application Support/Chameleon/settings.json`。

皮的内容按当前窗口自适应铺满（字号用 `clamp(px, vw, px)`），所以切换皮不会改变窗口尺寸。

## 目录结构

```
main.js               主进程：窗口 / 贴边折叠 / 托盘 / 快捷键 / 设置
preload.js            外壳预加载：暴露给渲染进程的 IPC
handle-preload.js     边缘小把手的预加载
src/index.html        窗口外壳结构
src/renderer.js       外壳交互：皮肤、模式、缩放、拖拽窗口
src/skins.js          伪装皮定义（主进程与渲染进程共用）
src/styles.css        外壳样式
src/handle.html/css/js  折叠后的小把手
build/                logo 与托盘图标的 SVG 源文件
scripts/gen-icons.js  从 SVG 生成 PNG（依赖本机 Chrome）
docs/images/          README 用的截图
```

## 免责声明

本项目是个人桌面工具开发的实践，请遵守所在公司的设备与网络使用规定。内置网页的版权归各站点所有，本工具不提供任何内容源。

## License

[MIT](LICENSE)
