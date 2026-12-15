# AGENTS.md — 点读翻译（日文小说阅读器）项目指南

> 本文件给 AI 编码助手和其他接手者看的。人类请看 `README.md`（若有）或 App 内「使用说明」。
> 遵循 [agents.md](https://agents.md/) 开放规范：项目根放一份，AI 工具打开此目录应优先读取。

---

## 1. 项目是什么

单文件静态 Web 应用（可打包成 Android APK），用于**沉浸式学日语**：导入一本日文 TXT，中文译文按需在线生成并缓存在本机，支持点击段落弹出翻译/拆句工具、双击朗读、长按用中文覆盖原文。

**核心设计约束（改动时必须遵守）：**

1. **单文件**：所有 HTML/CSS/JS 都在 `index.html`，无构建步骤、无框架、无外部 JS 依赖（字体除外）。不要引入 npm 包或拆成多文件，除非用户明确要求。
2. **纯前端 + 离线数据**：数据只存浏览器 IndexedDB，不上传服务器。翻译是唯一联网功能。
3. **按章加载**：一次只渲染当前章到 DOM，不要整本书铺开（这是为了解决卡顿）。
4. **保留手势语义**：单击=选中变红+工具菜单（约2.2秒后自动取消红色并收起菜单），双击=朗读，长按=中文覆盖。长按松手后译文**延迟约8秒自动恢复**原文，期间划动/滚屏会不断重置该计时器（便于浏览长译文）；点击其它段落/朗读/翻章则立即恢复原文。这三条是用户反复确认并多次调整的，不要改动。
5. **插件可扩展**：新功能优先通过插件 API 实现，而不是往主程序塞硬编码逻辑。

---

## 2. 文件结构

```
/workspace/bilingual-reader/
├── index.html          # 唯一源代码（HTML+CSS+JS 全部在此）
├── AGENTS.md           # 本文件：给 AI 的项目指南
└── fonts/              # 振り仮名字体（woff2，勿删除）
    ├── FurifontSansVF.woff2
    ├── FurifontSansRomajiVF.woff2
    └── FurifontSerifVF.woff2

/workspace/点读翻译.apk      # 交付的 APK（由 apk-build/ 构建，见第 8 节）
/root/.codebuddy/artifact/<id>/apk-build/   # Capacitor 构建目录（web → Android）
/root/.codebuddy/artifact/<id>/android-sdk/ # Android SDK
```

`index.html` 内部分区（按出现顺序，用注释标注 `/* ---------- XX ---------- */`）：

| 区 | 主要内容 |
|---|---|
| `<style>` | 主题变量、三界面、书架/详情/阅读、播放条、抽屉(sheet)、插件中心、使用说明 |
| `<body>` | header、shelfView/detailView/readerView、paraMenu、footer、player、各抽屉 |
| DB | IndexedDB 封装（`kv` object store） |
| 状态 | `S`、`DEF`、`VIEW`、`CI`、`HOLD` 等全局 |
| 章节识别 | `TOC_RULES` 规则库 + `parseBook` + 自适应兜底 |
| 段落切分 | `parseBook` 内的 `detectParaStyle`/`looksLikeParaEnd`（`sentence` 风格按句末标点切段）+ 老数据迁移 `reparaBook`（把段内 `\n` 的旧单段自动重切） |
| 长按覆盖 | `holdTranslate`/`releaseHold`/`armHoldRelease`（松手延迟恢复、划动保持）；`selTimer`/`selectPara`（单击红色自动取消） |
| 书架 | `renderShelf`、`importFiles` |
| 界面切换 | `showView`、`openDetail`、`renderDetail`、`openChapter`、`renderReader` |
| 翻译引擎 | `trGoogle/trMyMemory/trMicrosoft`、`translateText`、`holdTranslate`、`quickTranslate`、`translateScope` |
| 朗读引擎 | `TTS` 对象、`splitForSpeech`、`highlightSpeaking`；原生层 `NativeTTSPlugin.java` + `MainActivity.registerPlugin` + Manifest 的 TTS `<queries>` 声明 |

**朗读实现要点（重要）**：Android WebView/Capacitor 里 Web 的 `speechSynthesis` 会静默失败不发声，所以 `TTS.useNative()` 检测到 `Capacitor.Plugins.NativeTTS` 时走原生 `TextToSpeech`（Java 插件在 APK 工程的 `android/app/src/main/java/com/workbuddy/novelreader/NativeTTSPlugin.java`，通过 `ttsEvent` 事件回传 start/done/error）。网页浏览器环境则回退到 `speechSynthesis`。改 APK 原生代码后必须重新 `npx cap sync android` + `./gradlew assembleRelease`，并把新 APK 覆盖到 `/workspace/点读翻译.apk`。若改原生层，注意 targetSdk 36 需要在 Manifest 声明 TTS 服务的 `<queries>`，否则 TextToSpeech 绑定不到系统引擎。

**朗读语言默认日语**：`DEF.ttsLang='ja-JP'`，`TTS.lang` 从设置读取；Web 路径 `SpeechSynthesisUtterance.lang` 与原生 `native.speak({text,lang,rate,pitch,voice})` 都带该语言。原生插件必须读取 `lang` 并调用 `tts.setLanguage(Locale.JAPANESE)`（或按 `lang` 解析 Locale），否则 APK 仍会用系统默认中文语音；未传 `voice` 时优先选日语语音。设置项 `ttsVoice` 为空即「系统默认（日语）」，手动选了其它语音才跟随该语音的语言。

**可选 VOICEVOX 引擎**：设置项 `ttsEngine`（`system`|`voicevox`，默认 `system`）、`vvHost`（默认 `http://127.0.0.1:50021`）、`vvSpeaker`（默认 `1`）。`TTS.useVv()` 仅在网页/Electron 且未被降级时为真；原生 Android 仍走 `TextToSpeech`，不直连本地 Web 引擎。VOICEVOX 路径：`POST /audio_query?text=&speaker=` 取韵律 JSON，套用 `speedScale=rate`、`pitchScale=(pitch-1)*0.1`（夹到 ±0.15），再 `POST /synthesis?speaker=` 取 WAV 用 `Audio` 播放；`onended` 推进下一 chunk，`onerror`/网络失败走 `_vvFallback`（本批次置 `_vvDegraded` 回退系统 Web 语音，避免循环重试；新一次 `speak()` 复位）。`stopCurrent`/`pause`/`resume` 必须同时清理 `this._audio` 与 `_audioURL`。VOICEVOX 是第三方 LGPL v3/双许可软件，仓库不内置、不二次分发其安装包；新 settings 键经 `{...DEF,...st}` 合并向后兼容。

**拆句/词性实现要点（重要）**：`MORPH` 统一分词入口，APK 里用 Kuromoji 形态素分析（`kuromoji/kuromoji.js` + `kuromoji/dict/*.dat.gz` 共约 18MB，在 `init()` 里后台异步 `MORPH.init()` 加载，不阻塞首屏）。词典文件在 `kuromoji/dict/` 存为 `*.dat.gzx`（**不能叫 .gz**：Android aapt 打包时会把 assets 里 `.gz` 结尾文件自动 gunzip 成 `.dat`，导致 Kuromoji 请求 `.dat.gz` 404；改成 `.gzx` 规避），并在 `MORPH` 前有 `patchDictXHR` 把 Kuromoji 发出的 `.dat.gz` 请求改写为 `.dat.gzx`；`build.gradle` 里 `androidResources { noCompress += 'gzx' }` 避免二次压缩。词典就绪后 `MORPH_GEN++` 使旧 `c.splits[i]` 缓存失效，`getSplit` 按新引擎重算并尽量保留已翻译片段。`splitSentence` 按 Kuromoji 词边界分「文节」——实词起新片段、助词/助动词/非自立词附着于前、句读点断句，**绝不在词中间切**（这是修复旧版把「はい」切成「は/い」的关键）。`MORPH.tokens` 返回 `[{s,p,a}]`（p=词性 key，a=是否附着词）。`segWordsHTML` 把每词渲染成 `<span class="posw pos-xxx">` 按词性着色，配色走 CSS 变量 `--pos-*` 三套主题都有；设置项 `posColor` 控制开关，`posLegendHTML` 输出图例。**降级**：`file://` 或 Kuromoji 加载失败时（测试环境）自动用 `Intl.Segmenter('ja',word)` + 轻量词性推断，功能可用但粒度较粗；面板标题会显示「词性：精确/简版/加载中」。改了 `www` 内容必须 `npx cap sync android` 才会进 APK。词典体积使 APK 从约 25MB 增至约 43MB。
| 拆句/高亮/书签 | `MORPH`（Kuromoji 形态素分析）、`splitSentence`、`segWordsHTML`/`posLegendHTML`、`toggleMark`、`toggleBookmark` |
| 插件系统 | `PLUG` 对象、`PLUG_GROUPS`、模板库、导入导出 |

**UI 主题（二次元淡蓝玻璃风，重要）**：整体走淡蓝透明玻璃质感。CSS 变量在 `:root` 顶部——`--bg/--bg2` 淡蓝渐变背景（`body::before/after` 画柔光球+网格点缀）、`--card`/`--glass` 半透明白 + `backdrop-filter:blur`、主色 `--accent` 从旧版红 `#c0392b` 改为沉稳蓝 `#4a76b8`、`--accent2` 浅蓝。三套主题（light/sepia/dark）都已换成对应的玻璃配色；词性 `--pos-*` 是语义色不要随主题乱改。底栏 `footer .iconbtn.active` 是胶囊选中态，由 `showView()` 里的 `footMap` 驱动（shelf→btnShelf / detail→btnDetail / reader→btnHome；btnSet2 是抽屉不属于 view）。吉祥物是蓝发女仆 Q 版：`assets/maid_q.webp`（由参考图经 ImageGen 生成 + OpenCV flood-fill 抠背景得到），挂三处——空书架状态（`renderShelf`）、详情页 hero（`.dwaifu`，`renderDetail`）、章节末尾（`.endWaifu`，写死在 `chEnd` 的 HTML）。**两个 file input 的隐藏靠 `#dirInput,#fileInput{display:none!important}`**（它们不在 `.importbtns` 内，旧的 `.importbtns input` 选择器漏掉了，导致原生文件框暴露，务必保留这条）。截图回归脚本：`/tmp/nrtest/ui_shot.js`（file:// 即可，走词典降级）。

**拆句面板交互（重要）**：片段译文是**覆盖原文**而非上下两段——`.chip2s` 用 `display:inline-grid` + `grid-template-areas:'stack'` 让 `.seg`(日文) 与 `.ct`(译文) 叠在同一格；`.chip2s.tr .seg{visibility:hidden}` 隐藏日文、`.ct` 显示中文（accent 蓝）。无 `›` 分隔符，`spFlow gap` 收紧到 `3px 2px`、`chip2s padding:3px 7px`，片段字/译文都用 `calc(var(--fs) - 5px)`（比正文小，紧凑像点读卡片）——**用户明确要覆盖式、不要卡片上下式，别改回两段**。交互：点片段 `translateSeg` —— 有译文则 `chip.classList.toggle('tr')` 切换覆盖/恢复，无译文则翻译；面板头有「翻译全部」`translateSegsAll`、`恢复原文`(`data-sp="restore"` 移除所有 `.tr`，不删译文数据)、「收起」。注意 `translateSegsAll` 里给 chip 加 tr 必须是 `chip.classList.add('tr')`（不是 ct），翻译后动态插入「恢复原文」按钮。**阅读页顶栏字号控件 `A− 数字 A+`（`#fsCtl`）**：`stepFs(±1)` 分级调 `S.settings.fs`（15–26），经 `applySettings` 改 `--fs` 并持久化，与设置页 `#setFs` 滑块双向同步（`syncFsCtl()`）；由 `showView` 控制只在 reader 显示。回归脚本 `/tmp/nrtest/overlay_restore.js`（8 项）、`/tmp/nrtest/fs_and_cover.js`（14 项：字号+覆盖+紧凑）。
APK 图标已换成 **AI 直接生成的淡蓝大头**（不再是裁立绘）：候选在 `assets/icon_candidates/new/`，选定 `新图4_clean.png`（生成后右下角有"AI生成"水印，已用背景色覆盖抹掉），脚本 `/tmp/nrtest/apply_new_icon.py` 生成各 mipmap 的 `ic_launcher*.png`/`ic_launcher_foreground.png`，`values/ic_launcher_background.xml` 背景 `#DCEEFB`。想换图标就从候选里挑一张走同样脚本。

---

## 3. 数据模型

### 全局状态
```js
S = {
  books: [Book],      // 所有书
  cur: bookId,        // 当前书 id
  settings: {...}     // 见下方 DEF
}
VIEW = 'shelf' | 'detail' | 'reader'
CI   = 当前章索引（number）
HOLD = {active, i, orig, token}   // 长按覆盖临时状态
```

### Book / Chapter
```js
Book = {
  id, name, author, status, updated,
  lastChapter,        // 读到第几章（索引），"继续阅读"据此恢复
  tocRule, tocCustom, // 章节识别规则 id / 自定义正则
  chapters: [Chapter]
}
Chapter = {
  title,
  paras: [string],        // 段落日文原文
  trans: [string],        // 对应中文译文（'' 表示未翻译）
  marks: [i],             // 高亮段索引
  bookmarks: [i],         // 书签段索引
  splits: {i:{gen,segs:[{t,tr,toks:[{s,p,a}]}]}}, // 拆句缓存(gen=分词引擎代数,toks=词性标注)
  splitOpen: i|-1,        // 当前展开拆句的段
  scroll: number          // 该章滚动位置
}
```

### 设置键（`DEF`，缺键用默认值补齐）
`fs`(字号) `lh`(行距) `theme`(light/sepia/dark) `font`(mincho/sans) `clean`(清理杂质)
`furi`(off/sans/sansromaji/serif) `ttsRate` `ttsPitch` `ttsAuto`(off/on) `ttsVoice`
`ttsHighlight`(on/off) `transEngine`(auto/google/microsoft/mymemory)
> 插件通过 `api.addSettingRow(名,键,默认)` 可新增自定义设置键。

### IndexedDB（库名 `novel-reader`，版本 2，object store `kv`）
| key | 值 |
|---|---|
| `books` | `{books:[...], cur}` |
| `settings` | 设置对象 |
| `hintSeen` | 手势提示是否已读 |
| `plugins` | 插件数组（含 config） |
| `plugstore_<id>` | 某插件的私有存储 `api.store` |
| `plugcfg_<id>` | 某插件的配置 `api.config` |

> 修改存储结构时保持向后兼容：`init()` 里对 books 走 `migrateBook`，设置走 `{...DEF,...st}` 补齐。

---

## 4. 关键函数地图（改功能前先定位）

| 想改什么 | 去哪个函数 |
|---|---|
| 界面/导航 | `showView` `openDetail` `renderDetail` `goShelf` `openChapter` |
| 导入、分章 | `importFiles` `parseBook` `TOC_RULES` `doResplit` `renderRuleSheet` |
| 渲染段落 | `renderReader`（段落 HTML 在此生成，`.para[data-i]` 结构勿轻易改） |
| 翻译逻辑 | `translateText`（引擎分发）、`holdTranslate`（长按）、`quickTranslate`（菜单）、`translateScope`（批量） |
| 新增翻译引擎 | `TRANS_ENGINES` 对象 + `ENGINE_ORDER` 数组 + 设置项 `segTrans` |
| 朗读 | `TTS` 对象、`splitForSpeech`、`highlightSpeaking`、播放条绑定 |
| 手势 | `reader` 的 `pointerdown/pointerup` 监听（`G` 计时器区分单击/双击/长按） |
| 拆句/词性 | `MORPH`(形态素分析) `splitSentence`(文节分组) `isMainPart` `splitPanelHTML` `segWordsHTML` `posLegendHTML` |
| 高亮/书签 | `toggleMark` `toggleBookmark` `renderBookmarkList` |
| 假名注音 | `furiClass` `updateFuriBtn` + 字体 class（CSS `html[data-furi]`） |
| **插件系统** | `PLUG` `PLUG_GROUPS` `PLUG_EVENTS` `BUILTIN_PLUGINS` `PLUG_TEMPLATES` |
| **使用说明** | `#helpSheet` HTML + `openHelpSheet` |
| 初始化 | `init()`（文件末尾）—— 加载顺序：DB → settings → books → TTS → plugins → UI |

---

## 5. 插件系统（如何加插件 / 如何扩展插件能力）

### 5.1 运行机制
- 每个插件是一段 JS 字符串 `code`，用 `new Function('api', code)(api)` 执行，参数只有 `api`。
- 启用状态、代码、配置存 IndexedDB；`PLUG.loadAll()` 会重置所有挂载点后重跑全部启用插件。
- 插件列表顺序影响加载顺序（有 `↑↓` 排序按钮），后加载的可覆盖先加载的（如 `setTranslator`）。

### 5.2 插件 API 全参考（`api.xxx`）
**事件**（`api.on(名, 回调)`）：
`ready` `render`(book) `paraSelect`(i) `paraMenu`({i,book}) `scroll`(Y) `bookChange`(book)
`chapterChange`({chapter,book}) `viewChange`(view) `transDone`({i,text,scope,cached} 或 {done,fail,total,scope})
`markChange`({i,on}) `bookmarkChange`({i,on}) `importDone`({added,totalCh,books}) `settingsChange`(settings)

**数据读取**：
`api.paras()` 当前章段落数组 · `api.chapter()` 当前章 · `api.book()` 当前书 · `api.books()`/`api.allBooks()` 全部书 · `api.settings()` 设置 · `api.view()` 当前界面 · `api.chapterIndex()` 章序号 · `api.trans(i)` 第 i 段译文 · `api.chapterLabel(c,ci)` 章标题

**数据修改/导航**：
`api.setPara(i,text)` · `api.setTrans(i,text)` · `api.mark(i)`/`api.bookmark(i)`（切换并返回 bool）· `api.selectPara(i)` · `api.openChapter(ci)` · `api.goShelf()` · `api.openDetail(id)` · `api.render()`（刷新当前页）· `api.setSetting(键,值)`

**UI 挂载点**：
`api.addParaButton(名,fn)` 段落菜单（回调 `(i,chapter)`）· `api.addHeaderButton(名,fn)` 顶部栏 · `api.addShelfButton` 书架 · `api.addDetailButton` 详情页 · `api.addChBarButton` 章节栏 · `api.addFootButton` 底部栏 · `api.addSettingRow(名,键,默认)` 在设置里加开关

**翻译/朗读/工具**：
`api.translate(text)`→Promise · `api.setTranslator(fn)` 接管翻译（fn 为 async）· `api.speak(i,cont)` · `api.setSpeaker(fn)` · `api.css(cssText)` · `api.toast(文字)` · `api.copy(text)` · `api.download(名,text)`

**存储**：
`api.config` + `api.saveConfig()`（用户在编辑器填 JSON）· `api.store` + `api.saveStore()`

### 5.3 加一个新内置插件
在 `BUILTIN_PLUGINS` 数组加一项 `{id, name, desc, builtin:true, enabled:false, code:'...'}`。
`init()` 会自动把缺失的内置插件补进用户列表，**不会覆盖用户已有插件**。内置插件默认 `enabled:false`。

### 5.4 加一个新事件（让插件能订阅）
1. 把事件名加入 `PLUG_EVENTS` 数组（否则 `api.on` 会拒绝）。
2. 在对应业务函数里调用 `PLUG.emit('事件名', 参数)`。
3. 更新 App 内「API 参考」抽屉的文字 + 本文件 5.2 节。

### 5.5 加一个新 UI 挂载点
1. 在 `PLUG` 对象加数组字段（如 `xxxBtns:[]`）。
2. 在 `PLUG_GROUPS` 注册 `{xxx:{arr:'xxxBtns', render:renderPlugXxxBtns}}`。
3. 写 `renderPlugXxxBtns()`：生成带 `data-pluggrp="xxx" data-plugk="k"` 的按钮（可复用 `plugBtnsHTML('xxx')`），注入到目标容器。全局 click 委托会自动调用对应 fn。
4. `PLUG.loadAll()` 里重置该数组并调用渲染函数。
5. `api` 里加 `addXxxButton`（复用内部 `addBtn(grp,label,fn)`）。

### 5.6 插件模板库
`PLUG_TEMPLATES` 数组是「示例模板」，用户在插件中心点「✨ 示例模板」可一键套用。新增示例往这里加 `{name,desc,code}`。

---

## 6. 修改代码的工作流（务必遵守）

用户明确要求过：**"做完先检查好再发"**。每次改动后：

1. **语法检查**（必须）：
   ```bash
   cd /workspace/bilingual-reader
   python3.11 -c "import re;h=open('index.html',encoding='utf-8').read();open('/tmp/check.js','w',encoding='utf-8').write(re.search(r'<script>(.*)</script>',h,re.S).group(1))"
   node --check /tmp/check.js
   ```
2. **端到端回归测试**：测试脚本在 `/tmp/nrtest/`（临时目录，可能需重建）：
   - `test.js` — 三界面/继续阅读/长按覆盖/单击菜单/拆句/插件/假名（约 36 项）
   - `chapters.js` — 9 种章节格式识别
   - `engines.js` — 翻译引擎降级/切换/插件接管
   - `plugnew.js` — 插件挂载点/事件/导入导出/排序/模板/使用说明（30 项）
   - `fixes.js` — 段落切分/原生TTS/单击恢复/长按划动保持（16 项）
   - `hold_browse.js` — 长按划动浏览译文保持（5 项）
   - `split_pos.js` — 拆句不切碎词/词性着色/图例/开关（file:// 降级模式，10 项）
   - `split_pos_exact.js` — **Kuromoji 精确模式**拆句+词性（需先起 `python3 -m http.server 8899` 于工程根，9 项）
   - 运行：`cd /tmp/nrtest && node <脚本>.js`，要求全绿且零 JS 错误。
   - Playwright 用全局安装：`require('/root/.nvm/versions/node/v22.22.3/lib/node_modules/playwright')`（路径按实际 node 版本调整）。
   - 翻译接口用 `page.route('**/translate.googleapis.com/**', ...)` mock，返回结构 `[[['译文',原文]]]`。
3. **不要**为了赶进度跳过测试。有失败先定位是测试脚本问题还是应用问题，修到全绿。

---

## 7. 常见坑 / 注意事项

- **正则 `\b?` 是错的**：`\b` 是零宽断言不能加 `?` 量词。曾因此语法报错。
- **翻译返回结构**：Google 真实返回 `j[0]` 是 `[[译文,原文],...]`，解析要兼容字符串形态。
- **长按覆盖不改数据**：`holdTranslate` 只临时改 `jp.textContent`，松手 `releaseHold` 恢复；译文写进 `c.trans` 是缓存，原文 `c.paras` 永不被翻译覆盖。
- **切章/切界面会重渲染**：插件注入的 DOM 会被 `renderReader/renderDetail` 覆盖，所以挂载点要做成"每次渲染后重建"（见各 `renderPlugXxxBtns` + `renderReader` 末尾的 `setTimeout` 调用）。
- **插件按钮事件用全局委托**：动态注入的按钮不能逐个绑定，统一在 `document` 上按 `data-pluggrp/data-plugk` 委托。
- **分章阈值**：`scoreMatches` 要求命中数 ≥2 且不超过总行数一半（防误伤），短书 2 章也要能识别。
- **APK 体积约 25MB**，字体文件和 V8 运行时占大头。

---

## 8. 打包 APK（交付前）

网页改动测试通过后，同步进 Capacitor 并重建：

```bash
A=/root/.codebuddy/artifact/<id>/apk-build
cp /workspace/bilingual-reader/index.html "$A/www/index.html"
cp /workspace/bilingual-reader/fonts/*.woff2 "$A/www/fonts/"

export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
export PATH=$JAVA_HOME/bin:$PATH
export GRADLE_USER_HOME=/tmp/gradlehome          # 全局 init.gradle 有语法错误，必须用干净 home
export ANDROID_HOME=/root/.codebuddy/artifact/<id>/android-sdk
export ANDROID_SDK_ROOT=$ANDROID_HOME
cd "$A" && npx cap sync android
cd "$A/android" && ./gradlew assembleDebug --no-daemon

# 找到新 APK 替换交付物
APK=$(find "$A/android/app/build/outputs" -name "app-debug.apk" | head -1)
cp "$APK" /workspace/点读翻译.apk
# 验证内部资源是最新的
unzip -p /workspace/点读翻译.apk assets/public/index.html | grep -o '关键新功能字符串'
```

环境要点：JDK **21**、干净的 `GRADLE_USER_HOME=/tmp/gradlehome`、`npx cap sync` 会把 `www/` 同步到 `android/app/src/main/assets/public/`。 Capacitor settings 里的路径必须是 `../node_modules/@capacitor/android/capacitor`（相对 android/ 目录）。

---

## 9. 线上分享链接

用户另有一个线上版分享链接（`*.app.workbuddy.host/?sharecode=...`）。若用户要求更新线上，需重新发布网页；本仓库只负责本地网页 + APK，线上发布由用户/编排层决定，不要擅自假设已更新。

---

## 10. 用户偏好（重要）

- 用户要求：**遇到问题先查网上成熟方案，整理成选项让用户选，不要自己凭经验拍板**——除非用户明确说"你自行决定"。
- 用户重视：**交付前先自测，别急着发**。
- 沟通语言：简体中文。
- 不要把测试用的 mock / 调试代码留在 `index.html` 里。
