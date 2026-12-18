# 参与 BetterDots / Contributing to BetterDots

[简体中文](#简体中文) · [English](#english)

## 简体中文

### 从源码运行

使用 Node.js 22.4 或更高版本和 npm。依赖版本由 `package-lock.json` 固定。首次在仓库根目录运行以下命令。

```sh
npm ci
npx playwright-core install chromium --no-shell
npm test
```

测试会先构建 `dist/reader.js` 和浏览器扩展 `dist/web/`，随后使用合成对话和临时用户目录。开发 UI 时可反复执行 `npm run build` 并刷新 `demo.html`。通过 `DOTS_SCREENSHOTS=preview npm test` 更新示例图，无需个人会话或调试端口。

| 命令 | 用途 |
| --- | --- |
| `npm run doctor` | 只读检查文件、自动任务及可连接的主窗口。未连接时返回非零退出码。 |
| `npm start` / `npm stop` | 在真实客户端加载或移除已构建的阅读器。取消自动启用请运行「关闭阅读.command」。 |
| `npm run build:web` | 仅构建浏览器扩展。将生成的 `dist/web/` 作为已解压扩展加载。 |
| `npm run package:web` | 构建浏览器扩展并用 zip、unzip 生成和核验安装包，包含依赖许可。 |
| `npm run package` | 在 macOS 构建 ZIP 与 SHA-256 校验文件，自动解压并核对内容、脚本和文件权限。 |
| `npm run check` | 在 macOS 先跑全部测试，成功后再生成桌面和 Web 两个本地发布包。不会发布或注册启动项。 |

### 修改位置

| 文件 | 责任 |
| --- | --- |
| `dots.mjs`、`src/connection.mjs` | 诊断、进程与窗口校验、安装和撤销。只接受已核实的本机主窗口。 |
| `src/reader.js`、`src/themes.css` | 共用的会话更新、目录定位、样式变量和清理逻辑。 |
| `src/dots.js`、`src/reader.css` | Mac 版定位与排版。两侧可能都标记为 assistant-message，必须区分 .self。 |
| `web/content.js`、`web/chatgpt.css` | 网页会话的角色识别、滚动区、工具栏位置和段落样式。 |
| `web/manifest.json`、`web/popup.*` | 独立版本号、站点范围、图标与工具栏开关。 |
| `src/appearance.js`、`src/appearance.css` | 标题栏、预设菜单、字号与本地偏好。四款基础样式两端共用，Mac 版通过 `src/dots.js` 注册另外三款。 |
| `src/projects.js`、`src/projects.css` | Mac 本地项目选择与任务草稿。`src/connection.mjs` 只读查询 Codex 的 `state_5.sqlite` 项目索引。表结构变化时保留手动选取。 |
| `src/article.js`、`src/navigation.js` | 回复目录、会话目录、选中一组复制 Markdown。 |
| `src/preview.js`、`src/preview.css` | 识别代码、Markdown 和表格。解析失败时保留原始内容。 |
| `scripts/` | 构建、依赖声明、运行环境选择和发布包白名单。 |

界面改动优先补合成对话测试，覆盖窄窗口、流式输出、切换会话和卸载。加载器改动请使用临时目录。自动启用测试用空操作替代系统服务命令，保留真实的文件复制和配置解析。

浏览器测试在临时 Chromium 用户目录加载真实扩展，使用本机拦截的合成页面，覆盖作用范围、菜单、复制、滚动、标签页同步和暂停清理。普通开发不需要登录。公开发布前还要在 Chrome 和 Edge 上用测试账户验证真实网页的渲染与快捷键。

### 反馈与安全

普通问题请提供 BetterDots 版本以及浏览器或客户端环境版本和最短复现步骤。附图请用虚构内容，说明预期和实际表现。不要粘贴真实对话、账号信息、调试地址、状态文件、凭证或完整日志。

发现会导致私密数据泄露、误连进程或执行非预期脚本的问题，请使用仓库的私密漏洞报告渠道（如已启用）。如果暂时没有私密渠道，请仅请求维护者提供联系办法，避免在公开 Issue 中展示敏感细节。

### 功能取舍

| 参考 | 本项目如何应用 |
| --- | --- |
| [Toolbelt for ChatGPT](https://chromewebstore.google.com/detail/toolbelt-for-chatgpt/jfdonpeohbabalbajghlalbgcliijjmo) 的可搜索会话提纲 | 索引已加载的 Dot 回复和段首，点击回到原文，关闭面板即清空搜索。 |
| [ChatGPT Markdown Exporter](https://github.com/otaliptus/chatgpt-markdown-exporter) 的 Markdown 复制和导出 | 保留一组回复的代码和表格，复制范围由读者明确选择。 |
| [Codex Dream Skin](https://github.com/Fei-Away/Codex-Dream-Skin) 的临时窗口样式 | 复用本机接口、核实目标窗口，分别报告注册与窗口状态。 |

优先处理客户端升级后的兼容问题和阅读中断。后续可评估单组保存为文件、只保留在当前窗口的书签和英文界面。暂不引入全局聊天索引、云端同步或消息自动化。独立接入需先找到权限范围可控且可撤销的入口。

### 发布前检查

1. 按发布目标更新桌面版的 `package.json` 和锁文件，或网页版的 `web/manifest.json`。执行 `npm ci`、`npm audit` 和 `npm run check`。仓库工作流只做验证。
2. 使用干净的 Mac 账户解压 ZIP，确认离线页可用，首次启动提示可理解。验证真实 Dot 的两侧排版、分组、流式更新、目录、复制、任务卡和普通项目对话。
3. 在测试账户依次执行临时启用、自动启用、重启、覆盖升级与关闭。确认窗口恢复、启动任务和副本清理，并记录版本组合。
4. 检查截图和发布文件不含个人信息，确认许可证与第三方声明齐全。在 `release/` 中用 `shasum -a 256 -c 文件名.zip.sha256` 校验。公开发布需维护者另行执行。

## English

### Build and test

Use Node.js 22.4 or later and npm. Run these commands in the repository root.

```sh
npm ci
npx playwright-core install chromium --no-shell
npm test
```

Tests build both targets and run against synthetic conversations in temporary profiles. No personal account or debugging port is needed. Run `npm run build` and refresh `demo.html` to try the desktop layout. Use `DOTS_SCREENSHOTS=preview npm test` to regenerate the sample images.

| Command | What it does |
| --- | --- |
| `npm run doctor` | Checks the build, automatic startup and available client windows. Returns a nonzero exit code if it cannot connect. |
| `npm start` / `npm stop` | Loads or removes the reader in the running client. Use `关闭阅读.command` to unregister automatic startup. |
| `npm run build:web` | Builds the extension in `dist/web/` for loading as an unpacked extension. |
| `npm run package:web` | Builds and verifies the extension archive with zip and unzip. |
| `npm run package` | Builds and checks the Mac archive, executable permissions and checksum on macOS. |
| `npm run check` | Runs all tests and packages both targets on macOS. It leaves publishing and installation to the maintainer. |

### Where to make changes

- **Desktop** — `dots.mjs` and `src/connection.mjs` handle diagnostics and connection checks. Keep the local process and main window checks intact. In `src/dots.js` and `src/reader.css`, check for `.self` because both sides can use the same message class.
- **Shared reader** — `src/reader.js` and `src/themes.css` handle rendering and cleanup. See `src/appearance.*` for preferences and the four shared presets. The Mac entry point in `src/dots.js` registers three additional styles. See `src/article.js` and `src/navigation.js` for outlines and copying, and `src/preview.*` for rich formats. Keep the source visible if parsing fails.
- **Mac project picker** — `src/projects.*` builds user-reviewed drafts from local paths. `src/connection.mjs` reads only project names and roots from Codex’s `state_5.sqlite` index. Preserve manual selection if the schema changes.
- **Browser** — `web/content.js` and `web/chatgpt.css` adapt the reader to ChatGPT. Keep site access limited to chatgpt.com in `web/manifest.json`. The toolbar controls live in `web/popup.*`.
- **Packaging** — the scripts in `scripts/` build each target, select the runtime, generate license notices and list files to include.

Use synthetic conversations for screenshots and tests. Cover narrow windows, streaming replies, switching conversations and cleanup. Test installation with a temporary home and stubbed system services. Browser tests load the extension into an isolated Chromium profile with simulated pages.

### Feedback and privacy

For bug reports, include the BetterDots version, client or browser version, minimal steps, expected result and actual result. Keep private chats, account details, debugging addresses, state files, credentials and full logs out of reports. Use private vulnerability reporting if available. Otherwise ask for a private contact before sharing sensitive details.

### Design and release checks

The outline draws on [Toolbelt for ChatGPT](https://chromewebstore.google.com/detail/toolbelt-for-chatgpt/jfdonpeohbabalbajghlalbgcliijjmo), and group copying draws on [ChatGPT Markdown Exporter](https://github.com/otaliptus/chatgpt-markdown-exporter). The Mac plugin uses [Codex Dream Skin](https://github.com/Fei-Away/Codex-Dream-Skin) for temporary window changes. Keep search local to the loaded conversation and copying under the reader’s control.

1. Update the desktop version in `package.json` and the lockfile or the browser version in `web/manifest.json`. Run `npm ci`, `npm audit` and `npm run check`.
2. Extract the Mac archive in a clean account. Check the offline demo, first launch, both sides of a Dot conversation, grouping, streaming, navigation and copying. Verify that task cards, the composer and regular project conversations stay intact.
3. Test temporary and automatic activation, restart, upgrade and removal. Verify cleanup and record the client versions. Check the live ChatGPT layout and keyboard shortcuts in Chrome and Edge using test accounts.
4. Check screenshots and archives for personal data. Verify the license and notices. From `release/`, run `shasum -a 256 -c <archive>.zip.sha256` with the actual checksum filename. Publishing is a separate step.
