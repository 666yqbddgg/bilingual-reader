# 点读翻译 · 源码与重新打包说明

作者：阴晴不定大哥哥

这份源码包含**两部分**：

| 目录 | 内容 | 用途 |
|---|---|---|
| 根目录（`index.html` 等） | 网页版源码（单文件应用 + 本地服务器 + 词典/字体/立绘） | 直接用浏览器运行，可部署到 GitHub Pages 等静态空间 |
| `electron/` | 桌面版打包工程 | 把同一个网页应用打包成 Windows / macOS / Linux 安装包 |

> 两者用的是**同一个 `index.html`**。`electron/` 内自带一份资源副本，改了根目录的 `index.html` 后，打包桌面版前先同步过去（见下文）。

---

## 一、网页版源码

```
index.html               唯一源代码：HTML + CSS + JS 全在这里（约 140KB）
serve.js                 零依赖本地服务器（Node 内置模块，无需 npm install）
启动-Windows.bat         Windows 双击启动
启动-Mac-Linux.command   Mac / Linux 启动
assets/maid_q.webp       界面吉祥物
fonts/                   振り仮名字体（3 个 woff2）
kuromoji/                精确拆句引擎 + 12 个形态素词典（.dat.gzx）
```

**运行**：装好 Node.js 后，Windows 双击 `启动-Windows.bat`；Mac/Linux 执行 `bash 启动-Mac-Linux.command`。浏览器会自动打开 `http://localhost:8080/`。

**部署静态站点**：本目录可直接作为站点根目录发布，`.gitignore` 已排除缓存/系统文件。使用 GitHub Pages 时，在 Settings → Pages 选择 `main` 分支根目录即可（`.nojekyll` 确保词典文件不被处理）。

详细功能与手势说明见 `README.md`，架构与开发约定见 `AGENTS.md`。

---

## 二、桌面版打包工程（electron/）

用 Electron 28 把网页应用包成桌面程序。主进程 `main.js` 内置了一个 HTTP 服务器加载应用——这一步很关键：它让 Kuromoji 词典和翻译接口在桌面端走 `http://` 加载，功能与浏览器版完全一致（不会因 `file://` 降级拆句）。

### 打包前准备

1. 安装 [Node.js](https://nodejs.org)（LTS 版即可）。
2. **同步最新源码**：如果改过根目录的 `index.html`，先复制到工程内：

   ```bash
   cp index.html electron/index.html
   # 若改了 assets/fonts/kuromoji，也要同步对应目录
   ```

3. 进入工程目录：`cd electron`

### 一键打包

```bash
# 首次运行会自动 npm install
./build.sh win      # Windows：安装版 + 免安装版 exe
./build.sh linux    # Linux：AppImage + deb
./build.sh mac      # macOS：Intel + Apple 芯片（zip）
./build.sh all      # 全部平台
```

产物在 `electron/dist/` 下。Windows 版在 Linux 上打包需要 wine：`sudo apt install wine64 wine32`。脚本已内置镜像加速、关闭签名、dmg 模块占位等处理。

也可以手动：`npm install` 后执行 `npm run build:win` / `build:linux` / `build:mac`。

### 各平台产物

| 平台 | 产物 | 备注 |
|---|---|---|
| Windows | `点读翻译 Setup 1.0.0.exe`（安装版）、`点读翻译 1.0.0.exe`（免安装） | 未签名，首次运行 SmartScreen 选"仍要运行" |
| Linux | `点读翻译-1.0.0.AppImage`、`bilingual-reader_1.0.0_amd64.deb` | AppImage 需 `chmod +x` |
| macOS | `点读翻译-1.0.0-mac.zip`（Intel）、`点读翻译-1.0.0-arm64-mac.zip`（M 系列） | 解压得 `.app`；Linux 无法生成 `.dmg`（依赖苹果 hdiutil），故用 zip 分发 |

### 更换图标

把新图标放到 `electron/build/icon.png`（建议 512×512 以上），执行：

```bash
cd electron && python3 make_icon.py
```

会自动生成 `icon.ico`（Windows）、`icon.icns`（macOS）、`icon512.png`（Linux）。

---

## 三、技术要点

- **词典加载**：Kuromoji 词典以 `.dat.gzx` 存放（规避 Android aapt 自动解压 `.gz` 的坑），前端 XHR 把 `.dat.gz` 请求改写为 `.dat.gzx`，拿到 gzip 字节后自行解压。服务器**不能**设置 `Content-Encoding: gzip`，否则二次解压失败——`serve.js` 和 `main.js` 都已正确处理。
- **朗读 TTS**：浏览器/桌面版默认用系统 `speechSynthesis`（需系统有日语语音包），可选接本地 VOICEVOX 引擎（`127.0.0.1:50021`，设置里切引擎）；APK 版用原生 `TextToSpeech`（Java 插件，在 Android 工程内，不在此源码包）。VOICEVOX 为第三方软件，安装包不随本仓库分发。
- **翻译**：Google / Microsoft / MyMemory 多引擎自动降级，结果缓存到浏览器 IndexedDB，不上传服务器。
- **拆句**：Kuromoji 形态素分析按词边界分「文节」，不在词中间切，并按词性着色。

许可证：MIT —— 见 `LICENSE`。
