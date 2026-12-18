# BetterDots

**Codex Dots 阅读增强插件** · 在原会话里调整排版、搜索章节、复制 Markdown。

**A reading plugin for Codex Dots.** Adjust typography, jump to a section and copy Markdown without leaving the conversation.

**[下载 Mac 版 / Download for macOS · 1.3.0](https://github.com/justLearner/BetterDots/releases/download/v1.3.0/BetterDots-1.3.0-macOS.zip)** · [发布说明与校验文件 / Release notes and checksum](https://github.com/justLearner/BetterDots/releases/tag/v1.3.0)

[简体中文](#简体中文) · [English](#english) · [对话样式](#对话样式) / [Styles](#conversation-styles) · [本地项目](#本地项目选择器) / [Project picker](#local-project-picker) · [贡献指南 / Contributing](CONTRIBUTING.md) · [MIT](LICENSE)

![BetterDots · Codex Dots 排版与目录 / Typography and outline in a sample conversation](preview/demo.png)

## 简体中文

BetterDots 是一款非官方的本地阅读插件。它把连续的 Dot 回复排成正文，保留原来的输入框和消息操作。普通 Codex 项目对话保持原样。界面截图均使用合成对话。

### 离线体验

下载并解压 [Mac 版 1.3.0](https://github.com/justLearner/BetterDots/releases/download/v1.3.0/BetterDots-1.3.0-macOS.zip)，用近期版本的 Chrome 打开文件夹里的 [demo.html](demo.html)。点右上角的 **Aa 排版** 切换样式。再点目录图标，搜索「清单」，按回车跳转。体验页使用本地示例，不需要登录或安装 Dream Skin。

从 GitHub 下载源码后，在项目根目录依次运行 `npm ci` 和 `npm run build`，再打开 [demo.html](demo.html)。构建需要 Node.js 22.4 或更高版本，详见[开发说明](CONTRIBUTING.md)。

### 在 macOS 上启用

Mac 版需要 macOS、带有 Dot 会话入口的桌面客户端，以及已应用主题的 [Codex Dream Skin](https://github.com/Fei-Away/Codex-Dream-Skin)。普通项目对话不应用 Dot 排版。

> **先了解权限。** Dream Skin 会开启本机调试接口，允许程序读取和控制窗口。该接口没有身份验证，同一台电脑的其他进程也可能访问它。只在可信设备上运行可信来源的版本。关闭 BetterDots 不会关闭这个接口。要结束调试会话，请完全退出客户端，再按常规方式打开。详见 [Dream Skin 的安全说明](https://github.com/Fei-Away/Codex-Dream-Skin#safety)。

1. 保持解压后的文件夹完整。用 Dream Skin 应用主题，等客户端主窗口打开。
2. 双击 **检查状态.command**。首次看到「未启用」属正常现象。如果提示「已暂停」，请先在 Dream Skin 中重新应用主题。
3. 双击 **启用阅读.command**，再打开已有文字回复的 Dot。看到右上角的目录图标和 **Aa** 即已生效。首次建议先用这个临时模式。

脚本会优先使用应用内置的 Node.js，缺少时才需要单独安装 Node.js 22.4 或更高版本。支持查找 `/Applications` 和 `~/Applications` 下的 ChatGPT.app 或 Codex.app。应用名称与位置符合条件仍需要客户端具备 Dot 页面。macOS 如提示阻止未签名脚本，请先核对来源和发布方提供的校验值，切勿关闭系统安全保护。

| 想做什么 | 操作 |
| --- | --- |
| 查看是否已安装 | 双击「检查状态.command」。自动启用表示已注册启动任务，窗口状态表示当前是否已加载。两者分别显示。 |
| 临时开启 | 双击「启用阅读.command」作用于当前可连接的主窗口。新开、重载或重启窗口后可再次运行。 |
| 自动开启 | 确认临时模式正常后，按需双击「自动启用.command」。在登录和 Dream Skin 状态文件变化时尝试加载，无常驻轮询。 |
| 升级或回退 | 解压目标版本并重新启用。使用自动模式时，还要运行该版「自动启用.command」替换本机副本。 |
| 恢复原样 | 双击「关闭阅读.command」，会先取消自动任务并清理副本，再恢复可连接的窗口。若无法连接，完全退出客户端即可清除窗口内的样式。 |

自动模式只在用户主动运行后写入 `~/Library/Application Support/BetterDots/` 和 `~/Library/LaunchAgents/local.betterdots.reader.plist`。关闭后保留下载的文件夹和外观偏好。希望重置偏好时，先在排版面板点「恢复默认」。

### 对话样式

Mac 版 1.3.0 在原有四款排版之外，新增三款专为 Dot 会话设计的样式。打开右上角的 **Aa 排版**，点选名称即可在当前会话中比较效果。下表用同一段合成对话展示两种外观。

| 浅色 / Light | 深色 / Dark |
| --- | --- |
| **薄荷光点 · Mint**<br>每组回复开头标一颗光点，你的消息用薄荷色渐变。 | **Mint**<br>A small light marks each reply group. Your messages have a mint gradient. |
| ![薄荷光点浅色示例](preview/mint.png) | ![Mint in dark mode](preview/mint-dark.png) |
| **蓝调回声 · Echo**<br>声波标记短回复，你的消息用深蓝底和白字。 | **Echo**<br>A waveform marks short replies. Your messages appear in white on deep blue. |
| ![蓝调回声浅色示例](preview/echo.png) | ![Echo in dark mode](preview/echo-dark.png) |
| **落日山岚 · Dusk**<br>短回复使用柔和底色，你的气泡右下角有一轮落日。 | **Dusk**<br>Short replies have a soft tint. A sunset sits in the corner of your messages. |
| ![落日山岚浅色示例](preview/dusk.png) | ![Dusk in dark mode](preview/dusk-dark.png) |

三款样式均由 CSS 绘制，无需下载图片，跟随客户端切换浅色和深色。「蓝调回声」和「落日山岚」会为含标题、列表、代码块或表格的回复保留整行宽度。输入框、操作卡和普通项目对话保持原样。独立的网页扩展仍提供四款基础样式。

![Mac 版的七款对话样式、字号和格式预览开关](preview/presets.png)

**简洁**适合日常聊天，**青墨**强调层级，**书页**使用宋体和暖色标题，**紧凑**减少行距。两侧字号同步调整，范围为 12–18 px。选择会保存在本机。点 **恢复默认** 可回到简洁、14 px、开启格式预览。

### 本地项目选择器

Mac 版 1.3.0 已包含本地项目选择器。网页版不提供此功能。选择与草稿流程已用合成对话测试，尚未验证真实 Dot 任务的执行结果。

在 Dot 里同时选中前端和后端项目，就能把两个项目的本地路径一起放进草稿。比如，要核对接口，可以勾选图中的 **Atlas** 和 **地图服务**，将模式切到 **只读分析**，再问 Dot。

> 请对照两个项目，找出地图页面调用的接口，列出前后端字段不一致的地方，并标明对应文件。

![Mac 版项目选择器，演示多选和任务说明预览](preview/projects.png)

1. **连接 Mac。** 在 Dot 个人资料的「电脑」中确认这台 Mac 已连接，保持桌面客户端打开、电脑在线。连接前请了解 [Dot 的本机访问权限](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot)。
2. **选择范围。** 点右上角的文件夹图标，或在草稿末尾输入 `@项目名` 搜索。可以勾选多个项目，也可以只选文件夹或文件。
3. **核对并发送。** 默认选择「只读分析」。需要改代码时选「允许修改」。展开「预览任务说明」核对路径，点「插入草稿」将说明追加到原有文字后，再自行发送。插入失败时可用「复制说明」。

**哪些信息会发给 Dot？** 插件启用时从 Codex 本地索引读取项目名和根路径。它不会读取或打包所选源码，也不会自动发送消息。发送后，完整路径会出现在对话中。两种模式表达你的任务要求，实际读写权限仍由客户端控制。

- 新增项目后，重新运行「启用阅读.command」刷新列表。遇到空目录或取不到路径时，在访达中选中目标按 ⌥⌘C，把完整路径粘贴到搜索框后按回车。
- 关闭面板后，勾选项会保留，模式恢复为只读。再次引用时点「插入草稿」。切换会话或重新启用插件会清空勾选项。

### 阅读与复制

![按组搜索标题，单独复制回复](preview/navigation.png)

- **会话目录**汇总当前已加载的 Dot 回复。搜索目录中的标题或段首，点击结果或按回车跳到首个匹配项，Esc 关闭。较早的内容可能需要先向上滚动加载。目录不做全文搜索。
- **回复内目录**识别多个标题、加粗小标题和 Markdown 预览中的标题。长文没有标题时会按段首取样。窗口宽时显示在右侧，窄时显示在回复上方。
- **复制 Markdown**按原生消息分组复制已加载的回复正文。只复制选中的一组，跳过自己发送的消息和操作卡片。尽量保留标题、列表、代码与表格。嵌套格式、合并单元格或附件可能无法完整还原，粘贴前请核对内容。

![深色模式下的代码、Markdown 和 CSV](preview/formats-dark.png)

- 代码支持语法高亮、换行、源码和复制。Markdown 围栏使用 `md` 或 `markdown` 标记。预览不会执行消息中的脚本，远程图片以描述文字代替。
- 原生表格可切换为 Markdown。CSV、TSV 以第一行为表头，点击「复制表格」可将制表符分隔的内容粘贴到电子表格。含内嵌换行或制表符的数据建议复制源码。
- 超过 10 万字符的块、超过 5,000 个单元格的 CSV、TSV 或原生表格保留原样。遇到异常，可从「Aa 排版」关闭格式预览。

### 数据和兼容范围

阅读器在当前窗口处理内容，不上传对话，不建立聊天历史库，不读取附件文件。只在点击复制时写入系统剪贴板。目录搜索词随面板关闭清空。Mac 版外观偏好保存在客户端本地的 `betterdots:appearance:v2`。

Mac 版接入复用 Dream Skin 已开启的本机连接。工具不会修改应用安装包、启动调试服务或改写对话记录。页面结构和 Dream Skin 的状态格式可能随版本改变。此前对接环境为 ChatGPT `26.1212.42035` 与 Dream Skin `1.5.26`，每个新版本仍需在真实客户端复核。

Mac 版遇到问题请先运行「检查状态.command」。若已启用但没有入口，确认打开的是有文字回复的 Dot，然后重新运行「启用阅读.command」。仍无法显示时，请按[贡献与反馈说明](CONTRIBUTING.md)提供不包含私人内容的复现步骤。

### 可选的浏览器扩展

![网页版的排版和目录，使用合成对话演示](preview/web.png)

BetterDots for ChatGPT 是独立的 Chrome 和 Edge 扩展，使用 Manifest V3，仅在 `https://chatgpt.com/*` 生效。无需安装 Mac 版、Node.js 或 Dream Skin。

1. 解压 `BetterDots-Web-版本号.zip` 到一个会长期保留的文件夹。确认第一层就能看到 `manifest.json`。从源码构建时运行 `npm ci` 和 `npm run build:web`，使用生成的 `dist/web/`。
2. 打开 Chrome 的 `chrome://extensions` 或 Edge 的 `edge://extensions`，开启「开发者模式」，点击「加载已解压的扩展程序」，选择上一步的文件夹。
3. 刷新已打开的 ChatGPT 标签页，进入一条已有文字回复的会话。点击页面上方 **Aa 排版** 或旁边的目录图标。窄窗口仅显示 **Aa** 和目录图标。
4. 在浏览器工具栏点开 BetterDots，可以随时暂停或恢复全部已加载扩展的 ChatGPT 标签页。更新时替换原文件夹内容，在扩展管理页点「重新加载」，再刷新网页。卸载时在管理页点「移除」并刷新网页。

扩展仅申请本机存储权限和上述网站的页面访问范围。仅存储启用状态与排版偏好，复制动作会写入系统剪贴板。页面结构变化可能影响回复识别。遇到问题时可先暂停，再用合成内容复现。

安装步骤可参阅 [Chrome 官方说明](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked) 和 [Edge 官方说明](https://learn.microsoft.com/en-us/microsoft-edge/extensions/getting-started/extension-sideloading)。

## English

BetterDots is an unofficial reading plugin for Dot conversations in the Codex desktop app on macOS. It displays consecutive replies as continuous text and keeps the original composer and message actions. Regular Codex project threads are unaffected. All screenshots use sample conversations. The controls are currently in Chinese.

### Try it offline

Unzip `BetterDots-<version>-macOS.zip` and open [demo.html](demo.html) in a recent version of Chrome. Try the outline icon and **Aa 排版** at the top right. The demo runs locally without a login or Dream Skin. If you downloaded the source code, run `npm ci` and `npm run build` in the project folder before opening the demo. See the [build instructions](CONTRIBUTING.md#english) for prerequisites.

### Set up the Mac plugin

You need a Mac desktop client with Dot conversations and an active theme in [Codex Dream Skin](https://github.com/Fei-Away/Codex-Dream-Skin). The launcher looks for ChatGPT.app or Codex.app in `/Applications` and `~/Applications`. It uses the bundled Node.js runtime when available, otherwise it requires Node.js 22.4 or newer.

> Dream Skin enables a local debugging interface without authentication. Other processes on the same computer may be able to read and control the window. Use it only on a trusted Mac. Disabling BetterDots leaves this interface open. Fully quit the client and reopen it normally to end the session. See [Dream Skin safety notes](https://github.com/Fei-Away/Codex-Dream-Skin#safety).

1. Keep the extracted folder intact. Apply a theme in Dream Skin and wait for the main window.
2. Double-click **检查状态.command** to check whether automatic loading is registered and whether the reader is active in the current window.
3. Double-click **启用阅读.command** to enable BetterDots in open windows. Open a Dot with at least one text reply and look for **Aa** and the outline button. Run the command again after opening or reloading a window if needed.
4. Optionally run **自动启用.command** to load the reader at login and when Dream Skin updates its state. Run it again after upgrading to refresh the installed copy.
5. Run **关闭阅读.command** to remove the launch agent and installed copy and restore connected windows. If the client is unreachable, quit it fully. Your downloaded files and appearance preferences are retained.

Automatic mode uses `~/Library/Application Support/BetterDots/` and `~/Library/LaunchAgents/local.betterdots.reader.plist`. If macOS blocks an unsigned script, verify its source and checksum before proceeding. Keep system protections enabled.

### Conversation styles

Open **Aa 排版** in a Dot conversation or the offline demo. Mac 1.3.0 adds three styles to the [style menu](preview/presets.png). Compare the [light and dark examples](#对话样式) using the same sample conversation.

- **薄荷光点 (Mint)** marks the start of a reply group with a soft glow and gives your messages a mint gradient.
- **蓝调回声 (Echo)** pairs a small waveform beside short replies with deep blue bubbles for your messages.
- **落日山岚 (Dusk)** puts a sunset in the corner of your messages and gives short replies a warm background.

All three use CSS, require no image downloads and follow the client’s appearance. Echo and Dusk keep the full reading width for replies with headings, lists, code blocks or tables. The composer and action cards keep their original layout.

The Mac plugin and the browser extension share four styles. Choose **简洁** for a neutral layout, **青墨** for teal headings, **书页** for serif text or **紧凑** for tighter spacing. Adjust both sides from 12 to 18 px. Preferences stay on your device. **恢复默认** restores 简洁 at 14 px with previews enabled.

### Local project picker

Mac 1.3.0 includes the project picker. It is exclusive to the desktop plugin. Tests used sample conversations to verify selection and drafting. End-to-end execution with a live Dot remains unverified.

Select two projects to give your dot both local paths in one draft. For example, select **Atlas** and **地图服务** in the [sample picker](preview/projects.png), choose read-only analysis, and ask your dot to compare them.

> Find the API calls made by the map page. List any field names that differ between the client and server, and point me to the relevant files.

1. **Connect your Mac.** Check **Computers** in your dot’s profile. Review [local computer access](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot) before connecting. Keep the desktop app open and the Mac online.
2. **Select the scope.** Click the folder icon at the top right or type `@projectName` at the end of your draft. Select one or more projects, folders or files.
3. **Review and send.** Choose **只读分析** for read-only analysis (default) or **允许修改** to request edits. Expand **预览任务说明** to check the paths, then click **插入草稿** to append the instructions to your draft. Send it yourself. Use **复制说明** to copy the instructions if insertion fails.

**What does your dot receive?** At activation, BetterDots reads project names and root paths from the local Codex index. It never reads or bundles the selected source files or sends the message for you. Sending the draft shares the full paths with your dot. The mode tells your dot what you want it to do. The client still controls file access.

- Run **启用阅读.command** again to refresh the project list. For an empty folder or a missing path, select the item in Finder, press Option-Command-C, paste the path into the search box and press Return.
- Closing the panel keeps your selections and resets the mode to read-only. Click **插入草稿** again to reuse the paths. Switching conversations or reloading the plugin clears the selection.

### Read and copy

- **会话目录** searches headings and paragraph openings in loaded replies. Press Enter to jump to the first match or Esc to close. Scroll up to load older replies. Longer answers also get an outline beside the text or above it on narrow screens.
- **复制 Markdown** copies one group of replies. It skips your prompts and action cards. Review complex tables, nested formatting and attachments after pasting.
- **格式预览** enables syntax highlighting, line wrapping, Markdown rendering and table previews. Use **源码** for the source and **复制表格** for spreadsheet-ready text. For cells with embedded tabs or line breaks, copy the source instead. Blocks over 100,000 characters and CSV, TSV or native tables with more than 5,000 cells keep their original rendering.

### Privacy and compatibility

BetterDots processes loaded content locally. It does not upload conversations, build a chat archive, read attachment files or run code from messages. It writes to the clipboard when you choose to copy. The Mac plugin saves appearance preferences under `betterdots:appearance:v2`. It reuses Dream Skin’s local connection without modifying the installed client.

The desktop integration was developed with ChatGPT `26.1212.42035` and Dream Skin `1.5.26`. Changes to the client or Dream Skin can affect compatibility. See the [contributing guide](CONTRIBUTING.md#english) for troubleshooting and reporting issues.

### Optional browser extension

BetterDots for ChatGPT is a separate Chrome and Edge extension for `https://chatgpt.com/*`. It needs no Mac plugin or Dream Skin. It uses local extension storage only for its on/off state and appearance settings.

1. Extract `BetterDots-Web-<version>.zip` into a permanent folder containing `manifest.json`. For a source build, use `dist/web/`.
2. Open `chrome://extensions` or `edge://extensions`. Enable developer mode, click **Load unpacked** and select the folder.
3. Refresh ChatGPT and open a conversation with a text reply. Use the toolbar popup to pause or resume the extension. After an update, reload the extension and refresh the page. Remove it from the browser’s extension manager to uninstall.

## 许可 / License

[MIT](LICENSE) © 2026 BetterDots contributors

构建时生成第三方许可声明。发布包不含 Dream Skin 或官方客户端。

Each build includes `THIRD-PARTY-NOTICES.txt` for bundled dependencies. Dream Skin and the desktop client are distributed separately.
