理想之城 · ΠΟΛΙΤΕΙΑ — 官方宣传站
==================================

《理想之城》是一款以柏拉图学园为舞台的古希腊哲学题材游戏（Godot 4.8 · Forward Plus）：启动后先进入全屏二维「学园主控台」，从醒目的金色入口经加载页步入按需加载的三维学园探索。
本目录是它的纯静态宣传站：HTML5 + CSS3 + 原生 JavaScript，无构建步骤。

## 页面

- `index.html` — 首页：世界观、学园主控台与双态加载流程、核心数据、玩法概览、精选辩题、典籍、操作键位、技术架构
- `Pages/features.html` — 玩法特色：以哲学辩论（含自由辩坛 K 键）与古希腊文献阅读为核心（辩论规则、65 道辩题、14 位辩手、61 部馆藏典籍与阅读器、辩题文献对照），学园主控台 / 加载流程 / 探索 / 收集 / 操作 / 面板 / 任务成就 / 技术架构从简介绍
- `Pages/gallery.html` — 画面展示：可切换学园舆图、14 件古物、14 位辩手、馆藏封面与新增封面选览、氛围概念图（点击放大灯箱）
- `Pages/download.html` — 下载游戏：GitHub Releases 游戏下载入口、开发进度（含主控台、加载页与自由辩坛）、运行环境与数据说明、本地演示预约表单、常见问题
- `Pages/editor.html` — 资源编辑器：浏览 / 编辑 / 校验 / 导出 `Data/` 下的游戏数据或任意 JSON

## 在线访问（GitHub Pages）

- 网站链接：<https://chrontas.github.io/-/>
- GitHub 仓库：<https://github.com/Chrontas/->
- 部署分支：`main` 分支根目录（静态站点，含 `.nojekyll`）。

### 游戏下载入口

页面中的「下载游戏」按钮全部指向仓库发布页：<https://github.com/Chrontas/-/releases>。
要开放实际下载，只需在 GitHub 仓库的 **Releases → Draft a new release** 中创建版本（例如 `v0.1.0`），把 Godot 导出的安装包（如 `Politeia-Windows.zip`、`Politeia-macOS.zip`、`Politeia-Linux.zip`）拖入附件并发布；网站无需再改，按钮打开发布页即可下载。

### 更新网站

```bash
cd Politeia.website
git add -A
git commit -m "update site"
git push origin main
```

## 本地预览

```bash
cd Politeia.website
python3 -m http.server 8000
# 浏览器打开 http://localhost:8000/
```

（也可用 `npx serve` 或编辑器 Live Server。注意：`Assets/`、`Pages/`、`Data/` 大小写敏感，改名目录会断链。）

## 目录结构

```
Politeia.website/
├─ index.html
├─ Pages/                  features / gallery / download / editor
├─ Assets/
│  ├─ css/                 main.css（站点主题）、editor.css（编辑器主题）
│  ├─ js/                  common.js（图标精灵·导航·滚动显现·子导航·灯箱·预约表单）
│  │                       gallery.js（舆图底图切换）
│  │                       editor.js + editor-types.js（通用 JSON 编辑器与数据适配器）
│  └─ images/              WebP 图片与 favicon.svg
├─ Data/                   游戏数据副本：game_data.json / fs_data.json / tasks.json / achievements.json / sample.json
└─ README.md
```

## 数据与资源来源

- 文案与数字均整理自游戏项目的 `Resource/Data/Guide/game_data.json`、`Resource/Data/Guide/fs_data.json`、任务、成就、辩题、书籍索引与地图锚点数据；副本已放入 `Data/`。两份 Guide 数据已同步更新为：二维学园主控台（Home）主场景、AppMain 双态入口与加载页、重制版夜色学园旅行者手记、自由辩坛、Godot 4.8，以及七位作者 61 部馆藏典籍与 65 道辩题。
- `Assets/images/` 中的舆图（`map-cartoon.webp` / `map-scan.webp`）、14 件古物图标（`relic-*.webp`）、14 位辩手立绘（`portrait-*.webp`）、《理想国》封面（`cover-politeia.webp`）与六部新增文献封面（`cover-athenaion-politeia.webp` 等）取自游戏内资源；`scene-*.webp` 与 `hero-academy.webp` 为古希腊时代氛围概念图（非实机截图），页面内已注明。
- 预约表单为本地演示：邮箱只保存在浏览器 `localStorage`（键 `politeia_reserve_email`），不上传服务器。

## 资源编辑器

- 左侧可点击四个内置数据按钮直接载入（需通过本地 HTTP 服务器访问，`file://` 下 fetch 会被浏览器拦截），也可拖入任意 JSON。
- 适配器（`editor-types.js`）：
  - `tasks` 任务配置：分类引用下拉、前置 / 互斥 / 后续引用校验、后继链路对称性提示
  - `achievements` 成就配置：嵌套 category → achievements 展开、id 重复与 trigger 结构校验
  - `fs_manual` 文件说明（`fs_data.json`）：路径列、空标题与重复路径校验
  - `game_manual` 玩法说明书（`game_data.json`）：操作方式 / 说明内容 / 补充提示列、空标题校验
  - `consult` 旧版咨询面板结构（保持兼容）
  - 其他 JSON 走通用自动建模；任何文件都可在「原始 JSON」页签整档编辑
- 保存时仅在浏览器内生成 `*_copy.json` 副本，不修改原文件。

## 内容更新简要说明

- 新增玩法 / 辩题 / 典籍条目时，同步更新 `Pages/features.html` 与 `Data/` 下的副本即可；主控台、加载流程或手记布局变动时，同时更新 `index.html` 的「学园主控台」区块与 `Pages/features.html#shell`。
- 新增配色或组件统一写在 `Assets/css/main.css` 顶部 CSS 变量中；图标在 `Assets/js/common.js` 的 `SPRITE` 里以 `<symbol id="i-xxx">` 添加，并在页面用 `<svg class="i"><use href="#i-xxx"></use></svg>` 引用。
