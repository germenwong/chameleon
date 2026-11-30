'use strict';

/**
 * 伪装皮定义：主进程（托盘菜单）和渲染进程（实际渲染）共用这一份。
 * 每个皮包含：id / 名称 / 标题栏文案 / 圆点颜色 / 作用域 CSS / 内容 HTML。
 * 内容按当前窗口铺满，字号用 vw 跟随窗口缩放，窗口尺寸永远不变。
 */
(function (root, factory) {
  const skins = factory();
  if (typeof module === 'object' && module.exports) module.exports = skins;
  else root.SKINS = skins;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const BASE = `
    .skin { position: absolute; inset: 0; overflow: hidden; }
    .skin * { box-sizing: border-box; }
  `;

  return [
    /* ------------------------------------------------------------ */
    {
      id: 'ad',
      name: '会员促销',
      brand: '广告',
      accent: '#ff7a1a',
      css:
        BASE +
        `
        .skin-ad {
          display: flex;
          background: #f6f4f0;
          color: #22252a;
          font-size: clamp(9px, 2.1vw, 14px);
        }
        .skin-ad .badge {
          position: absolute; top: 4%; left: 4%;
          padding: 1px 5px; border: 1px solid #e0dcd4; border-radius: 3px;
          font-size: 0.76em; letter-spacing: 2px; color: #a3a7ae;
        }
        .skin-ad .close {
          position: absolute; top: 3%; right: 3%;
          width: 2.2em; height: 2.2em; display: grid; place-items: center;
          border-radius: 6px; color: #a3a7ae; font-size: 1.4em;
        }
        .skin-ad .body {
          flex: 1; display: flex; align-items: center; gap: 2em;
          padding: 8% 6% 6%;
        }
        .skin-ad .copy { flex: 1 1 auto; min-width: 0; }
        .skin-ad .kicker { font-size: 0.8em; letter-spacing: 1.6px; color: #b3876a; }
        .skin-ad h1 {
          margin: 0.35em 0 0; font-size: 2.2em; line-height: 1.28;
          font-weight: 600; letter-spacing: 0.5px; color: #1f2226;
        }
        .skin-ad p { margin: 0.7em 0 0; font-size: 0.9em; line-height: 1.7; color: #7b8089; }
        .skin-ad .price { display: flex; align-items: baseline; gap: 0.3em; margin-top: 1em; }
        .skin-ad .now { font-size: 2.2em; font-weight: 700; line-height: 1; color: #cf7440; }
        .skin-ad .unit { font-size: 0.85em; color: #8a8f98; }
        .skin-ad .old { font-size: 0.85em; color: #a9aeb6; text-decoration: line-through; }
        .skin-ad .cta {
          margin-top: 1.2em; height: 2.6em; padding: 0 1.8em;
          border-radius: 6px; background: #23262b; color: #fff;
          font-size: 1em; letter-spacing: 1px;
        }
        .skin-ad .note { margin-top: 1.2em; font-size: 0.78em; color: #a9aeb6; }
        .skin-ad .visual { flex: 0 0 38%; display: grid; place-items: center; }
        .skin-ad .card {
          position: relative; width: 100%; aspect-ratio: 1.55;
          display: flex; flex-direction: column; justify-content: flex-end;
          padding: 1.1em; border-radius: 14px; color: #fff;
          background: linear-gradient(150deg, #2c3138, #414852);
          box-shadow: 0 12px 28px rgba(35, 38, 43, 0.18);
        }
        .skin-ad .card::after {
          content: ""; position: absolute; top: 1.1em; right: 1.1em;
          width: 3.4em; height: 3.4em; border-radius: 50%;
          border: 1px solid rgba(255, 255, 255, 0.16);
        }
        .skin-ad .card i {
          position: absolute; top: 1.3em; left: 1.1em;
          width: 0.65em; height: 0.65em; border-radius: 50%; background: #d9a06a;
        }
        .skin-ad .card small { font-size: 0.72em; letter-spacing: 3px; color: rgba(255, 255, 255, 0.55); }
        .skin-ad .card strong { margin-top: 0.25em; font-size: 1.1em; font-weight: 600; }
        @media (max-width: 560px) {
          .skin-ad .visual { display: none; }
          .skin-ad .body { padding: 12% 8% 8%; }
          .skin-ad h1 { font-size: 1.9em; }
        }
        `,
      html: `
        <div class="skin skin-ad">
          <span class="badge">广告</span>
          <span class="close">×</span>
          <div class="body">
            <div class="copy">
              <div class="kicker">新客专享 · 限时特惠</div>
              <h1>超值会员<br />限时特惠</h1>
              <p>年卡直降 200 元，首月仅需 9.9 元，随时可退。</p>
              <div class="price"><span class="now">¥9.9</span><span class="unit">/ 首月</span><span class="old">¥29.9</span></div>
              <button class="cta">立即抢购</button>
              <div class="note">广告 · 图片仅供参考</div>
            </div>
            <div class="visual">
              <div class="card"><i></i><small>PREMIUM</small><strong>年度会员</strong></div>
            </div>
          </div>
        </div>
      `,
    },

    /* ------------------------------------------------------------ */
    {
      id: 'terminal',
      name: '终端日志',
      brand: 'zsh',
      accent: '#57c98a',
      css:
        BASE +
        `
        .skin-term {
          display: flex; flex-direction: column;
          background: #1b1c1e; color: #cfd2d6;
          font-family: "SF Mono", Menlo, Consolas, monospace;
          font-size: clamp(6px, 1.85vw, 11.5px);
        }
        .skin-term .tabs {
          display: flex; align-items: center; gap: 1.2em;
          padding: 0.5em 0.9em; background: #232427;
          border-bottom: 1px solid #2e2f33;
          font-size: 0.95em; color: #8b9097;
        }
        .skin-term .tab.on { color: #e6e8ea; }
        .skin-term .tabs .right { margin-left: auto; font-size: 0.9em; color: #6b7078; }
        .skin-term .body {
          flex: 1; padding: 0.7em 0.9em; line-height: 1.62; overflow: hidden;
          white-space: nowrap;
        }
        .skin-term .dim { color: #6b7078; }
        .skin-term .ok { color: #57c98a; }
        .skin-term .warn { color: #d7b26a; }
        .skin-term .path { color: #7aa2f7; }
        .skin-term .cmd { color: #e6e8ea; }
        .skin-term .cursor {
          display: inline-block; width: 0.5em; height: 1.05em;
          background: #cfd2d6; vertical-align: -0.15em;
        }
        `,
      html: `
        <div class="skin skin-term">
          <div class="tabs">
            <span class="tab on">build</span><span class="tab">gradle</span><span class="tab">logcat</span>
            <span class="right">~/dev/app-android · feature/login</span>
          </div>
          <div class="body">
            <div class="dim">Last login: Thu Nov 27 17:52:11 on ttys003</div>
            <div class="cmd">$ ./gradlew assembleDebug</div>
            <div class="dim">Starting a Gradle Daemon, 1 busy Daemon could not be reused</div>
            <div class="dim">Configure project :app</div>
            <div><span class="ok">&gt; Task</span> :app:preBuild UP-TO-DATE</div>
            <div><span class="ok">&gt; Task</span> :app:preDebugBuild UP-TO-DATE</div>
            <div><span class="ok">&gt; Task</span> :app:compileDebugKotlin</div>
            <div><span class="warn">w:</span> <span class="path">LoginViewModel.kt:42</span> variable 'state' is never used</div>
            <div><span class="warn">w:</span> <span class="path">PlayerService.kt:88</span> 'onStartCommand' is deprecated</div>
            <div><span class="ok">&gt; Task</span> :app:kaptDebugKotlin</div>
            <div><span class="ok">&gt; Task</span> :app:mergeDebugResources</div>
            <div><span class="ok">&gt; Task</span> :app:mergeDebugNativeLibs</div>
            <div><span class="ok">&gt; Task</span> :app:stripDebugSymbols</div>
            <div><span class="ok">&gt; Task</span> :app:packageDebug</div>
            <div><span class="ok">&gt; Task</span> :app:assembleDebug</div>
            <div class="dim">Deprecated Gradle features were used in this build</div>
            <div class="ok">BUILD SUCCESSFUL in 12s</div>
            <div class="dim">42 actionable tasks: 38 executed, 4 up-to-date</div>
            <div class="cmd">$ <span class="cursor"></span></div>
          </div>
        </div>
      `,
    },

    /* ------------------------------------------------------------ */
    {
      id: 'ci',
      name: '构建流水线',
      brand: 'jenkins',
      accent: '#4bbf7a',
      css:
        BASE +
        `
        .skin-ci {
          display: flex; flex-direction: column;
          background: #1f242c; color: #cdd3db;
          font-size: clamp(6px, 1.8vw, 11px);
        }
        .skin-ci .head {
          display: flex; align-items: center; gap: 0.7em;
          padding: 0.55em 0.9em; border-bottom: 1px solid rgba(255,255,255,.07);
          font-size: 0.95em; color: #9aa3ae;
        }
        .skin-ci .head b { color: #e8ebef; font-weight: 600; }
        .skin-ci .head .badge {
          margin-left: auto; padding: 0.1em 0.5em; border-radius: 8px;
          background: rgba(224, 169, 75, .18); color: #e0a94b; font-size: 0.88em;
        }
        .skin-ci .main { flex: 1; display: flex; min-height: 0; }
        .skin-ci .stages {
          flex: 0 0 30%; padding: 0.8em 0.7em; display: flex; flex-direction: column; gap: 0.8em;
          border-right: 1px solid rgba(255,255,255,.07);
        }
        .skin-ci .stage { display: flex; align-items: center; gap: 0.55em; color: #7f8792; font-size: 0.94em; }
        .skin-ci .stage.on { color: #e8ebef; }
        .skin-ci .led { width: 0.6em; height: 0.6em; border-radius: 50%; background: #3a4048; flex: 0 0 auto; }
        .skin-ci .stage.done .led { background: #4bbf7a; }
        .skin-ci .stage.run .led { background: #e0a94b; box-shadow: 0 0 0 0.25em rgba(224,169,75,.16); }
        .skin-ci .log {
          flex: 1; padding: 0.8em 0.9em; line-height: 1.75; color: #9aa3ae;
          font-family: "SF Mono", Menlo, Consolas, monospace; overflow: hidden;
        }
        .skin-ci .t { color: #5d6673; }
        .skin-ci .k { color: #7aa2f7; }
        .skin-ci .g { color: #57c98a; }
        `,
      html: `
        <div class="skin skin-ci">
          <div class="head">app-android <b>#1284</b> · feature/login <span class="badge">RUNNING</span></div>
          <div class="main">
            <div class="stages">
              <div class="stage done on"><span class="led"></span>Checkout</div>
              <div class="stage done on"><span class="led"></span>Build</div>
              <div class="stage run on"><span class="led"></span>Unit Test</div>
              <div class="stage"><span class="led"></span>Package</div>
              <div class="stage"><span class="led"></span>Deploy</div>
            </div>
            <div class="log">
              <div><span class="t">[12:01:03]</span> Started by upstream project</div>
              <div><span class="t">[12:01:05]</span> Gradle 8.7 / JDK 17 (arm64)</div>
              <div><span class="t">[12:01:07]</span> Resolving dependencies</div>
              <div><span class="t">[12:01:12]</span> <span class="k">&gt; Task</span> :app:compileDebugKotlin</div>
              <div><span class="t">[12:01:20]</span> <span class="k">&gt; Task</span> :app:processDebugResources</div>
              <div><span class="t">[12:01:26]</span> <span class="k">&gt; Task</span> :app:mergeDebugAssets</div>
              <div><span class="t">[12:01:31]</span> <span class="k">&gt; Task</span> :app:testDebugUnitTest</div>
              <div><span class="t">[12:01:44]</span> 128 tests completed</div>
              <div><span class="t">[12:01:48]</span> 128 tests, <span class="g">128 passed</span></div>
              <div><span class="t">[12:01:52]</span> <span class="k">&gt; Task</span> :app:minifyReleaseWithR8</div>
              <div><span class="t">[12:02:02]</span> <span class="k">&gt; Task</span> :app:assembleRelease</div>
              <div><span class="t">[12:02:14]</span> <span class="g">Build succeeded</span> · artifacts 3</div>
            </div>
          </div>
        </div>
      `,
    },

    /* ------------------------------------------------------------ */
    {
      id: 'diff',
      name: '代码评审',
      brand: 'MR !482 · review',
      accent: '#7aa2f7',
      css:
        BASE +
        `
        .skin-diff {
          display: flex; flex-direction: column; background: #fff; color: #1f2328;
          font-family: "SF Mono", Menlo, Consolas, monospace;
          font-size: clamp(5.6px, 1.55vw, 10.5px);
        }
        .skin-diff .head {
          display: flex; align-items: center; gap: 0.7em; padding: 0.7em 1em;
          background: #f6f8fa; border-bottom: 1px solid #e4e8ee;
          font-size: 1em; color: #59606a;
        }
        .skin-diff .tag { background: #0f7b48; color: #fff; border-radius: 10px; padding: 0.1em 0.6em; font-size: 0.86em; }
        .skin-diff .head .right { margin-left: auto; }
        .skin-diff .body { flex: 1; overflow: hidden; }
        .skin-diff .file { padding: 0.45em 1em; background: #fafbfc; border-bottom: 1px solid #eef1f5; color: #424a54; }
        .skin-diff .hunk { color: #6a737d; background: #f1f8ff; padding: 0.2em 1em; }
        .skin-diff .line { display: flex; line-height: 1.62; }
        .skin-diff .ln {
          flex: 0 0 3.2em; text-align: right; padding-right: 0.7em; color: #9aa1aa;
        }
        .skin-diff .code { flex: 1; white-space: pre; padding-right: 1em; overflow: hidden; }
        .skin-diff .del { background: #ffebe9; }
        .skin-diff .add { background: #e6ffec; }
        .skin-diff .del .code { color: #82071e; }
        .skin-diff .add .code { color: #116329; }
        `,
      html: `
        <div class="skin skin-diff">
          <div class="head"><span class="tag">OPEN</span> 重构播放器状态管理 · 2 files <span class="right">reviewer: @zhang</span></div>
          <div class="body">
            <div class="file">app/src/main/java/com/demo/player/PlayerViewModel.kt</div>
            <div class="hunk">@@ -38,9 +38,11 @@ class PlayerViewModel : ViewModel() {</div>
            <div class="line"><span class="ln">38</span><span class="code">    private val _state = MutableStateFlow&lt;PlayerState&gt;(Idle)</span></div>
            <div class="line del"><span class="ln">39</span><span class="code">-   val state = _state.asStateFlow()</span></div>
            <div class="line del"><span class="ln">40</span><span class="code">-   fun play(url: String) {</span></div>
            <div class="line add"><span class="ln">39</span><span class="code">+   val state: StateFlow&lt;PlayerState&gt; = _state.asStateFlow()</span></div>
            <div class="line add"><span class="ln">40</span><span class="code">+</span></div>
            <div class="line add"><span class="ln">41</span><span class="code">+   fun play(url: String) {</span></div>
            <div class="line"><span class="ln">42</span><span class="code">        viewModelScope.launch {</span></div>
            <div class="line"><span class="ln">43</span><span class="code">            player.prepare(url)</span></div>
            <div class="line"><span class="ln">44</span><span class="code">        }</span></div>
            <div class="line"><span class="ln">45</span><span class="code">    }</span></div>
            <div class="hunk">@@ -52,6 +54,8 @@ class PlayerViewModel : ViewModel() {</div>
            <div class="line"><span class="ln">54</span><span class="code">    fun release() {</span></div>
            <div class="line add"><span class="ln">55</span><span class="code">+       player.stop()</span></div>
            <div class="line add"><span class="ln">56</span><span class="code">+       _state.value = Idle</span></div>
            <div class="line"><span class="ln">57</span><span class="code">    }</span></div>
            <div class="hunk">@@ -61,5 +63,7 @@ class PlayerViewModel : ViewModel() {</div>
            <div class="line"><span class="ln">63</span><span class="code">    override fun onCleared() {</span></div>
            <div class="line add"><span class="ln">64</span><span class="code">+       release()</span></div>
            <div class="line add"><span class="ln">65</span><span class="code">+       super.onCleared()</span></div>
            <div class="line"><span class="ln">66</span><span class="code">    }</span></div>
            <div class="line"><span class="ln">67</span><span class="code">}</span></div>
          </div>
        </div>
      `,
    },

    /* ------------------------------------------------------------ */
    {
      id: 'dashboard',
      name: '数据看板',
      brand: '数据看板',
      accent: '#5b8def',
      css:
        BASE +
        `
        .skin-dash {
          display: flex; flex-direction: column;
          background: #12161c; color: #d7dee8;
          font-size: clamp(6px, 1.7vw, 10.5px);
        }
        .skin-dash .head {
          display: flex; align-items: center; gap: 0.8em; padding: 0.6em 0.9em;
          border-bottom: 1px solid rgba(255,255,255,.06); color: #8e99a8;
        }
        .skin-dash .head b { color: #eaf0f7; font-weight: 600; letter-spacing: .5px; }
        .skin-dash .head .right { margin-left: auto; font-size: .92em; }
        .skin-dash .cards {
          display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.5em;
          padding: 0.7em 0.8em 0;
        }
        .skin-dash .card {
          background: #182029; border: 1px solid rgba(255,255,255,.05);
          border-radius: 6px; padding: 0.55em 0.6em;
        }
        .skin-dash .card span { font-size: .82em; color: #74808f; }
        .skin-dash .card strong { display: block; margin-top: .25em; font-size: 1.5em; font-weight: 600; color: #eaf0f7; }
        .skin-dash .card em { font-style: normal; font-size: .8em; color: #4fbf8b; }
        .skin-dash .chart { flex: 1; padding: 0.6em 0.8em 0.8em; min-height: 0; display: flex; flex-direction: column; }
        .skin-dash .chart svg { width: 100%; flex: 1; min-height: 0; }
        .skin-dash .legend { display: flex; gap: 1em; font-size: .82em; color: #74808f; padding-top: .4em; }
        .skin-dash .dot { display: inline-block; width: .55em; height: .55em; border-radius: 50%; margin-right: .35em; }
        `,
      html: `
        <div class="skin skin-dash">
          <div class="head"><b>实时监控</b> · 生产环境 <span class="right">近 1 小时 · 自动刷新 30s</span></div>
          <div class="cards">
            <div class="card"><span>请求 QPS</span><strong>2,481</strong><em>▲ 4.2%</em></div>
            <div class="card"><span>P99 耗时</span><strong>128 ms</strong><em>▼ 6 ms</em></div>
            <div class="card"><span>错误率</span><strong>0.12%</strong><em>— 持平</em></div>
            <div class="card"><span>在线连接</span><strong>18.6k</strong><em>▲ 312</em></div>
          </div>
          <div class="chart">
            <svg viewBox="0 0 600 180" preserveAspectRatio="none">
              <defs>
                <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#5b8def" stop-opacity=".35" />
                  <stop offset="100%" stop-color="#5b8def" stop-opacity="0" />
                </linearGradient>
              </defs>
              <g stroke="rgba(255,255,255,.06)" stroke-width="1">
                <line x1="0" y1="45" x2="600" y2="45" />
                <line x1="0" y1="90" x2="600" y2="90" />
                <line x1="0" y1="135" x2="600" y2="135" />
              </g>
              <path d="M0,120 C40,110 60,80 100,86 C140,92 160,60 200,66 C240,72 260,100 300,92 C340,84 360,52 400,58 C440,64 460,96 500,88 C540,80 570,66 600,72 L600,180 L0,180 Z" fill="url(#g1)" />
              <path d="M0,120 C40,110 60,80 100,86 C140,92 160,60 200,66 C240,72 260,100 300,92 C340,84 360,52 400,58 C440,64 460,96 500,88 C540,80 570,66 600,72" fill="none" stroke="#5b8def" stroke-width="2" />
              <path d="M0,150 C50,146 80,132 120,136 C170,140 200,120 240,126 C280,132 320,140 360,130 C400,120 440,110 480,116 C520,122 560,112 600,118" fill="none" stroke="#4fbf8b" stroke-width="1.6" stroke-dasharray="4 3" />
            </svg>
            <div class="legend">
              <span><i class="dot" style="background:#5b8def"></i>QPS</span>
              <span><i class="dot" style="background:#4fbf8b"></i>成功率</span>
            </div>
          </div>
        </div>
      `,
    },

    /* ------------------------------------------------------------ */
    {
      id: 'sheet',
      name: '报表表格',
      brand: '营收明细.xlsx',
      accent: '#2f9e5f',
      css:
        BASE +
        `
        .skin-sheet {
          display: flex; flex-direction: column; background: #fff; color: #23272e;
          font-size: clamp(5.6px, 1.5vw, 10px);
        }
        .skin-sheet .toolbar {
          display: flex; align-items: center; gap: 0.9em; padding: 0.5em 0.8em;
          background: #f3f5f7; border-bottom: 1px solid #e2e6ea; color: #5d646e;
        }
        .skin-sheet .toolbar b { color: #23272e; font-weight: 600; }
        .skin-sheet .formula {
          display: flex; align-items: center; gap: 0.6em; padding: 0.35em 0.8em;
          border-bottom: 1px solid #e8ebef; color: #6b727c;
        }
        .skin-sheet .formula .box {
          flex: 1; border: 1px solid #dfe3e8; border-radius: 3px;
          padding: 0.15em 0.4em; color: #3c434c; background: #fff;
        }
        .skin-sheet .grid { flex: 1; overflow: hidden; }
        .skin-sheet table { width: 100%; border-collapse: collapse; table-layout: fixed; }
        .skin-sheet th, .skin-sheet td {
          border: 1px solid #e6e9ee; padding: 0.28em 0.5em; text-align: left;
          white-space: nowrap; overflow: hidden;
        }
        .skin-sheet th { background: #f3f5f7; color: #5d646e; font-weight: 500; }
        .skin-sheet .row-head { background: #f3f5f7; color: #808790; text-align: center; }
        .skin-sheet .num { text-align: right; font-variant-numeric: tabular-nums; }
        .skin-sheet .sel { outline: 2px solid #2f9e5f; outline-offset: -2px; }
        .skin-sheet .tabs {
          display: flex; gap: 0.6em; padding: 0.35em 0.8em;
          border-top: 1px solid #e6e9ee; background: #f7f9fa; color: #6b727c;
        }
        .skin-sheet .tabs .on { color: #2f9e5f; border-bottom: 2px solid #2f9e5f; }
        `,
      html: `
        <div class="skin skin-sheet">
          <div class="toolbar">
            <b>Q3_营收明细.xlsx</b><span>文件</span><span>开始</span><span>插入</span><span>数据</span><span>审阅</span>
            <span style="margin-left:auto">100%</span>
          </div>
          <div class="formula"><span>fx</span><span class="box">=SUM(D4:D12)</span></div>
          <div class="grid">
            <table>
              <colgroup>
                <col style="width: 7%" /><col style="width: 15%" /><col style="width: 15%" />
                <col style="width: 17%" /><col style="width: 22%" /><col style="width: 14%" />
              </colgroup>
              <tr><th></th><th>A</th><th>B</th><th>C</th><th>D</th><th>E</th></tr>
              <tr><td class="row-head">1</td><td>区域</td><td>渠道</td><td>订单数</td><td>营收</td><td>环比</td></tr>
              <tr><td class="row-head">2</td><td>华东</td><td>直营</td><td class="num">3,214</td><td class="num">486,230</td><td class="num">+8.4%</td></tr>
              <tr><td class="row-head">3</td><td>华南</td><td>直营</td><td class="num">2,876</td><td class="num">412,905</td><td class="num">+5.1%</td></tr>
              <tr><td class="row-head">4</td><td>华北</td><td>分销</td><td class="num">1,904</td><td class="num">298,470</td><td class="num">-1.8%</td></tr>
              <tr><td class="row-head">5</td><td>西南</td><td>分销</td><td class="num">1,102</td><td class="num">176,820</td><td class="num">+2.3%</td></tr>
              <tr><td class="row-head">6</td><td>华中</td><td>直营</td><td class="num">1,466</td><td class="num">221,340</td><td class="num">+3.6%</td></tr>
              <tr><td class="row-head">7</td><td>西北</td><td>分销</td><td class="num">642</td><td class="num">98,150</td><td class="num">-0.7%</td></tr>
              <tr><td class="row-head">8</td><td>东北</td><td>直营</td><td class="num">788</td><td class="num">121,680</td><td class="num">+1.2%</td></tr>
              <tr><td class="row-head">9</td><td>合计</td><td></td><td class="num">11,992</td><td class="num sel">1,815,595</td><td class="num">+4.9%</td></tr>
            </table>
          </div>
          <div class="tabs"><span class="on">明细</span><span>汇总</span><span>同比</span></div>
        </div>
      `,
    },

    /* ------------------------------------------------------------ */
    {
      id: 'doc',
      name: '需求文档',
      brand: '需求文档 v3',
      accent: '#5b8def',
      css:
        BASE +
        `
        .skin-doc {
          display: flex; flex-direction: column; background: #fff; color: #24292f;
          font-size: clamp(6.4px, 1.9vw, 11.5px);
          font-family: -apple-system, "PingFang SC", "Helvetica Neue", sans-serif;
        }
        .skin-doc .toolbar {
          display: flex; align-items: center; gap: 1em; padding: 0.55em 0.9em;
          background: #f4f6f8; border-bottom: 1px solid #e5e9ee; color: #5d646e; font-size: .95em;
        }
        .skin-doc .toolbar b { color: #24292f; font-weight: 600; }
        .skin-doc .page { flex: 1; padding: 1.2em 1.4em; overflow: hidden; }
        .skin-doc h1 { margin: 0 0 .2em; font-size: 1.55em; font-weight: 600; letter-spacing: .3px; }
        .skin-doc .meta { font-size: .82em; color: #8a919b; margin-bottom: 1em; }
        .skin-doc h2 { margin: 1.1em 0 .4em; font-size: 1.08em; font-weight: 600; }
        .skin-doc p { margin: 0 0 .55em; font-size: .95em; line-height: 1.85; color: #3d444d; }
        .skin-doc ul { margin: 0 0 .6em; padding-left: 1.2em; }
        .skin-doc li { font-size: .95em; line-height: 1.9; color: #3d444d; }
        .skin-doc li b { font-weight: 600; color: #24292f; }
        .skin-doc .todo { display: flex; align-items: center; gap: .5em; }
        .skin-doc .box {
          width: .8em; height: .8em; border: 1px solid #b7bec7; border-radius: 2px;
          display: inline-block; flex: 0 0 auto;
        }
        .skin-doc .box.done { background: #5b8def; border-color: #5b8def; }
        `,
      html: `
        <div class="skin skin-doc">
          <div class="toolbar"><b>需求文档 v3</b><span>文件</span><span>编辑</span><span>插入</span><span>协作</span><span style="margin-left:auto">已保存</span></div>
          <div class="page">
            <h1>登录模块改版需求</h1>
            <div class="meta">负责人：hgm · 更新于 11-27 17:40 · 3 人协作</div>
            <h2>一、背景</h2>
            <p>当前登录流程在弱网环境下失败率偏高（约 3.2%），且验证码与密码登录入口层级过深，新用户首次登录平均耗时 46 秒。</p>
            <h2>二、目标</h2>
            <ul>
              <li>登录成功率提升至 99% 以上</li>
              <li>首次登录耗时压缩到 20 秒内</li>
              <li>支持一键登录与账号密码双通道</li>
            </ul>
            <h2>三、待办</h2>
            <div class="todo"><span class="box done"></span><span>登录页视觉稿评审（已完成）</span></div>
            <div class="todo"><span class="box done"></span><span>弱网重试策略确认（已完成）</span></div>
            <div class="todo"><span class="box"></span><span>埋点方案与数据同学对齐</span></div>
            <div class="todo"><span class="box"></span><span>灰度 5% 验证，观察 3 天</span></div>
          </div>
        </div>
      `,
    },
  ];
});
