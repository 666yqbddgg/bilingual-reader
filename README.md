# 点读翻译 · 日文小说阅读器

> 作者：阴晴不定大哥哥

一个沉浸式学日语的**纯前端网页应用**：导入一本日文 TXT，中文译文按需在线生成并缓存到本机。支持单击段落选中并翻译、双击朗读、长按用译文覆盖原文，还有基于形态素分析的精确拆句与词性着色。

![吉祥物](assets/maid_q.webp)

> 所有数据只存在你自己的浏览器里（IndexedDB），不上传任何服务器；唯一联网的功能是翻译。

---

## 在线体验

<https://666yqbddgg.github.io/bilingual-reader/>

在线版依赖浏览器到翻译接口的跨域访问；若翻译失败，可在设置里切换到别的翻译引擎。所有生词 / 译文缓存只存在各自浏览器本地。

---

## 功能

- **书架管理**：扫描文件夹或批量选择多个 TXT，自动成为一本书；自动识别章节（第N章 / 第N話 / Chapter N 等），一章一章加载更流畅。
- **三种手势**：
  - 单击段落 → 选中变红并弹出菜单（拆分句子 / 高亮 / 书签 / 翻译），约 2 秒后自动恢复；
  - 双击段落 → 朗读（双击段落或底部播放条）；
  - 长按段落 → 用中文译文**覆盖原文**，松手后延迟约 8 秒自动恢复，期间划动/滚屏会保持译文便于阅读。
- **精确拆句 + 词性着色**：用 Kuromoji 形态素分析按词边界拆分，绝不把「はい」「ありません」这类词切碎；不同词性用不同颜色标注。
- **朗读 TTS**：默认用系统语音（浏览器 `speechSynthesis` / Android 原生 `TextToSpeech`，语言默认日语）；可选接入本地运行的 **VOICEVOX** 日语引擎（HTTP `127.0.0.1:50021`，可配说话人 ID、语速、音调），引擎连接失败时自动回退系统语音。
- **振り仮名注音**：可切换平假名 / 罗马字 / 明朝体注音字体。
- **主题与字号**：三套主题（明亮 / 米黄 / 暗色），阅读页 A−/A+ 字号调节。
- **插件系统**：可在设置里导入/导出插件，用 JS 扩展新功能（翻译器、朗读器、事件订阅、挂载点等）。
- **翻译引擎**：Google（快）/ Microsoft（准）/ MyMemory（稳）多服务，默认自动降级，结果本地缓存。

---

## 本地运行（Windows / Mac / Linux 通用）

这是一个纯静态网页，**不需要 npm install、不需要构建**。只需一个本地服务器把 `index.html` 用 `http://` 提供出去即可（直接双击 `index.html` 用 `file://` 打开也能看，但词典会因浏览器安全策略降级为简版拆句，翻译也可能受跨域限制）。

### 前置条件：安装 Node.js

三种系统都只需装一次 Node.js（选 LTS 版，一路默认即可）：<https://nodejs.org>

装完后，用下面任一种方式启动：

### Windows

双击仓库根目录的 **`启动-Windows.bat`**，浏览器会自动打开 <http://localhost:8080/>。

### Mac / Linux

在终端进入本目录，执行：

```bash
bash 启动-Mac-Linux.command
```

（也可以直接双击 `启动-Mac-Linux.command`。若提示无权限，先执行 `chmod +x 启动-Mac-Linux.command`。）

浏览器会自动打开；如果没有，手动访问 <http://localhost:8080/>。停止服务按 `Ctrl+C`。

### 通用命令

任何系统都可以直接在终端运行：

```bash
node serve.js          # 默认 8080 端口
node serve.js 3000     # 指定端口
```

若端口被占用，会自动尝试下一个端口。

---

## 自行部署（可选）

本仓库是纯静态站点，可托管到任意静态空间（GitHub Pages、Vercel、Netlify 等），把仓库根目录作为站点根目录发布即可。

使用 GitHub Pages：进入仓库 **Settings → Pages**，Source 选 `Deploy from a branch`，分支选 `main`、目录选 `/ (root)`，保存。根目录的 `.nojekyll` 确保 Kuromoji 词典等文件不被 Jekyll 处理。

---

## 日语朗读引擎（VOICEVOX，可选）

阅读器默认使用系统语音。若想要更自然、可换角色的日语朗读，可在本机安装并运行开源的 [VOICEVOX](https://voicevox.hiroshiba.jp/) 引擎，然后在「设置 → 朗读引擎」选择 **VOICEVOX**。

- 引擎默认地址 `http://127.0.0.1:50021`，可在设置里改为其它主机；「说话人 ID」对应 VOICEVOX 角色编号（默认 `1`）。
- 应用走 VOICEVOX 官方 HTTP API：`POST /audio_query` 生成韵律参数，`POST /synthesis` 返回 WAV 播放；语速、音调跟随设置项。
- 未启动引擎或连接失败时，自动回退系统语音，不影响阅读。
- **VOICEVOX 为第三方软件（LGPL v3 与另一专有许可双许可，各角色另有语音条款）**，本仓库不内置、不二次分发其安装包；请从官方渠道下载并遵守对应许可。

---

## 目录结构

```
.
├── index.html                  # 唯一源代码：HTML + CSS + JS 全在这里
├── serve.js                    # 零依赖本地服务器（Node 内置模块）
├── 启动-Windows.bat            # Windows 双击启动
├── 启动-Mac-Linux.command      # Mac / Linux 启动
├── .nojekyll                   # 让 GitHub Pages 原样提供词典文件
├── .gitignore
├── LICENSE                     # MIT
├── BUILD.md                    # 网页版 / 桌面版打包说明
├── AGENTS.md                   # 给 AI 助手/接手者的架构与约定说明
├── assets/
│   └── maid_q.webp             # 界面吉祥物（蓝发女仆 Q 版）
├── fonts/                      # 振り仮名字体（woff2）
│   ├── FurifontSansVF.woff2
│   ├── FurifontSansRomajiVF.woff2
│   └── FurifontSerifVF.woff2
├── kuromoji/                   # 精确拆句依赖
│   ├── kuromoji.js
│   └── dict/*.dat.gzx          # 形态素词典（前端自动 gunzip）
└── electron/                   # Electron 28 桌面版打包工程（自带一份资源副本，详见 BUILD.md）
```

---

## 桌面版打包

`electron/` 目录是 Electron 28 桌面版打包工程，可输出 Windows / macOS / Linux 安装包。打包步骤、各平台产物与图标更换见 [BUILD.md](BUILD.md)。

---

## 隐私

- 书籍、译文、书签、高亮、设置全部保存在浏览器 IndexedDB / localStorage，不上传。
- 翻译是把选中文本发送到公共翻译接口（Google / Microsoft / MyMemory）；除此之外无联网行为。
- 完全离线可用（除翻译外）：拆句、朗读、注音、书签均在本地完成。

---

## 许可

MIT —— 见 [LICENSE](LICENSE)。

---

## 给接手者

架构、数据模型、插件 API 与改动约定见 [AGENTS.md](AGENTS.md)。
