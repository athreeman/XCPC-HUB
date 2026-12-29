<a name="zh"></a>

# XCPC Hub v1.3.2

**简体中文** · [English](#en)　|　[第三方组件与数据来源](THIRD_PARTY.md#zh)

XCPC Hub 是一款面向 Windows 的算竞数据统计软件。你可以在同一个窗口查看 Codeforces、AtCoder 和牛客竞赛的训练记录，跟踪比赛表现，也可以和队友一起挑选练习题。

**本版更新**　发现更高的正式版时，主窗口顶部会显示提醒。手动检查预览版遇到 GitHub 接口限流时，应用会尝试读取公开发布列表。[了解更新方式](#zh-updates) · [更新日志](UPDATELOG.md)

<a name="zh-features"></a>

## 核心功能

[English](#en-features) · [返回顶部](#zh)

- **团队**　集中管理成员和团队，批量同步公开账号，查看 Rating 曲线、刷题流水和参赛记录。
- **训练统计**　查看每天提交了多少次、首次通过了多少道题，按平台和判题结果筛选记录，点击题名回到原题。
- **比赛记录与提醒**　沿着 Rating 曲线回顾每场比赛的表现，查看近期赛程并订阅开赛提醒。
- **随机抽题**　按难度、比赛时间和标签筛选 Codeforces 题目。组队训练时，可以排除任一队员已经通过的题目。
- **模板仓库**　用本地文件夹管理代码模板，支持搜索、语法高亮、编辑和 ZIP 导出。

<a name="zh-install"></a>

## 下载与安装

[English](#en-install) · [返回顶部](#zh)

安装组件页默认勾选「安装成功后启动 XCPC Hub」。取消勾选即可在安装后保持关闭，不影响登录 Windows 后自动启动的设置。

前往 [GitHub Releases](https://github.com/athreeman/XCPC-HUB/releases/latest) 下载 Windows x64 版本。下表以 v1.3.2 为例，下载时请确认文件名中的版本号与发行页一致。首次安装请选择完整安装包。v1.0.0 用户首次升级请手动下载完整安装包。

| 文件 | 用途 |
| --- | --- |
| `XCPC-Hub-1.3.2-x64.exe` | 完整安装包，支持离线安装和升级 |
| `XCPC-Hub-Uninstaller-1.3.2-x64.exe` | 可选独立卸载工具 |
| `SHA256SUMS.txt` | 上述两个程序的 SHA-256 校验值 |

程序未签名。手动下载后可在下载目录运行 PowerShell 命令 `Get-FileHash -Algorithm SHA256 -Path .\XCPC-Hub-*.exe`，与同一发行页的清单逐项比对。哈希用于检查文件完整性，不能验证发布者身份。安装版本识别组件使用 Windows .NET Framework 4.8。

<a name="zh-updates"></a>

## 软件更新

[English](#en-updates) · [返回顶部](#zh)

### 从旧版手动升级

如果 v1.2.0 或 v1.3.0 能显示新版本，却在下载时提示“无法连接 GitHub”，请用浏览器打开 [正式发布页](https://github.com/athreeman/XCPC-HUB/releases/latest)，核对版本并下载完整安装包。保存模板草稿，备份数据，从托盘退出程序，再运行安装包并选择保留数据。无需先卸载。

### 正式版提醒

正式版默认在启动约 3 秒后开始检查更新。发现更高正式版时，主窗口顶部会显示当前版本和可用版本。更新提醒只在应用内显示，不会发送 Windows 系统通知。

- **查看更新**　进入「关于 → 版本信息」查看新版详情。点击「下载更新」才会开始下载。
- **稍后再说**　关闭本次提醒。同一版本在本次运行期间不会重复提醒。下次启动检查仍发现该版本时，提醒会再次出现。

在「关于 → 版本信息」关闭「启动时检查正式版更新」可跳过启动检查。正式版连续运行期间仍会每 24 小时检查一次。也可以随时点击「检查正式版更新」。

### 手动检查预览版

在「关于 → 版本信息」点击「检查预览版」，查找标记为预发布的 Beta 和 RC 版本。后台正式版检查不会覆盖手动查询的预览版结果。试用预览版前请先备份数据。

GitHub API 限流或暂时不可用时，应用会尝试读取公开发布列表。「暂无预览版」表示查询成功但未找到符合条件的版本。若显示「操作失败」，请稍后重试或点击「打开发布页」手动查看。

### 下载与安装更新

从 v1.3.1 起，应用通过 Windows 系统代理设置访问 GitHub，包括检查版本、读取校验清单和下载安装包。若浏览器仅通过扩展使用代理，请确认系统代理也能访问 GitHub 和 `release-assets.githubusercontent.com`。部分临时连接错误会自动重试一次。下载中断后可点击“重新下载”，从头获取安装包。

确认下载后可查看进度或取消。校验通过后，先保存模板草稿，再点击“立即安装”。程序将退出并启动安装向导，升级时选择保留数据。待安装文件只保留到本次运行结束。正式版查询接口受限时，应用会自动尝试 GitHub 最新正式发布页。若仍无法连接，可通过“打开发布页”获取完整安装包。

<a name="zh-start"></a>

## 开始使用

[English](#en-start) · [返回顶部](#zh)

从项目的 Releases 页面下载 Windows x64 安装包。安装后，在账号设置中填入要同步的平台公开账号，无需提供密码。首次同步会读取历史提交，完成后即可在总览查看统计。

如果只想和队友抽题，在 **CF Random Picker** 中添加参与训练的 Codeforces Handle 即可。抽题名单与统计账号分开管理。

<a name="zh-sync"></a>

## 账号同步规则

[English](#en-sync) · [返回顶部](#zh)

在「设置 → 同步与数据」中为个人和团队账号选择更新方式。首次同步和手动全量校准查询全部历史。已有完整记录时默认回查最近 30 天内最多 1000 条旧提交，可设为 30–180 天、300–5000 条，或选择每次查询全部历史。个人历史查询可自定义起止日期，不受回查范围限制。新增提交仍会补齐，旧记录不会被截断。平台按整页或整场返回数据，遇到历史缺口时可能需要重新读取全部记录。

<a name="zh-teams"></a>

## 团队训练

[English](#en-teams) · [返回顶部](#zh)

1. **团队 → 成员管理**　添加或批量导入成员，至少填写一个平台账号。可以先建成员档案，再组队。点击团队页面右上角的「更新全部成员」批量同步，也可更新某位成员的全部平台或指定平台。展开「批量更新」可只更新勾选的成员。任务按平台账号排队，切换页面后仍可在顶部查看进度或取消。
2. **团队 → 团队管理**　创建团队，在团队列表中选择团队，从已有档案加入成员。同一成员可以加入多队，各队共用账号缓存。团队管理和团队数据中的批量更新只针对所选团队。停用后隐藏队员名单，恢复后可继续查看。移出成员或删除团队不会删除全局档案。删除全局成员则会解除其在所有团队中的关联，平台缓存仍保留。
3. **团队 → 团队数据**　选择一支团队后会在本机记住该选择。下次进入「团队」自动恢复，点击「团队列表」可切换团队。团队 Rating 默认按平台绘制当前成员的 Rating 曲线。点击图例可隐藏或恢复曲线，悬停评分点可查看比赛详情，点击可查看个人记录。拖动日期滑块可调整区间，左侧分段表可收起。AtCoder 的 Algorithm 和 Heuristic 分开展示。
   在 Rating 时间轴上拖动左右滑块可按日调整起止范围，点击「重置范围」返回全部历史。
4. 切换到 **最近比赛**，选择队员或平台查看最近 10 条参赛记录，点击比赛名称可查看详情。这里不受历史日期范围限制。
5. 切换到 **团队比赛** 查看全员参赛记录。可按成员、平台、最近 7/30/90 天、全部时间或自定义日期筛选。点击比赛名称查看对应成员的排名、评分变化与可确认的赛时提交。
6. **刷题流水** 按时间倒序列出当前团队的提交记录，每页 50 条。可按队员、平台、日期及判题结果筛选，点击题目打开原题。重复提交单独显示，首次通过按已同步历史标记。

CSV 示例（UTF-8，列顺序固定）

~~~csv
name,CF,AT,NC
成员 A,example_cf,example_at,
成员 B,,,123456
~~~

JSON 示例

~~~json
[{"name":"成员 A","CF":"example_cf","AT":"example_at"},{"name":"成员 B","NC":"123456"}]
~~~

团队档案与缓存保存在本机，与个人账号和抽题名单隔离。团队数据页面只读取本地记录。若同步失败或数据不完整，保留上次成功数据。平台未提供的数据以「—」表示，未收录比赛不代表没有参赛。

<a name="zh-privacy"></a>

## 数据与隐私

[English](#en-privacy) · [返回顶部](#zh)

检查更新会向 GitHub Releases API 请求公开发行信息，下载时访问 GitHub 及其附件分发服务。应用内检查请求包含软件版本，不附带竞赛账号、训练记录或模板内容。

训练记录、抽题批次和设置保存在本机。离线时仍可查看已同步的数据和本地模板。模板文件由你选定的文件夹管理，备份应用数据时请单独备份模板。

绑定账号、同步个人或团队记录、为队伍抽题时，软件会将所查询的公开账号标识发送给相应的[数据服务](THIRD_PARTY.md#zh)。例如，查询 AtCoder 提交记录会向 AtCoder Problems 发送用户名。获取最新赛程也需要联网。

<a name="zh-architecture"></a>

## 程序架构

[English](#en-architecture) · [返回顶部](#zh)

XCPC Hub 基于 Electron 构建。主窗口和抽题浮窗使用 React、TypeScript 和 CSS 渲染，共用主进程提供的服务。主进程通过 Node.js 访问公开数据源和本地文件，使用 SQLite 保存训练记录和抽题批次。抽题时，主进程启动 Python 子进程完成筛选和随机抽样。

```mermaid
flowchart TD
    A[主窗口] <--> C[预加载脚本 window.hub]
    B[抽题浮窗] <--> C
    C <-->|IPC| D[Electron 主进程]
    D <-->|请求与响应| E[各平台公开接口与页面]
    D <-->|读写| F[SQLite 与本地配置]
    D <-->|读写| G[本地模板仓库]
    D <-->|标准输入与输出| H[Python 抽题进程]
```

预加载脚本只向界面开放指定操作。主进程会检查请求来自哪个窗口，并限制浮窗可调用的功能。两个窗口共用同一批抽题结果，在一处移除或恢复题目，另一处也会更新。

### 主要数据流

**同步训练记录**　主进程统一调度网络请求，各平台适配模块分页读取提交记录，并将不同平台的字段转换为统一格式。同步服务按提交 ID 合并记录，重新计算通过题数和每日统计。遇到分页缺口时，程序会保留上次完整记录，等待用户处理。新数据写入本地数据库后，主进程通知界面刷新。

**同步团队账号**　主进程按平台和账号去重，复用个人同步逻辑。团队档案、快照与摘要使用独立的 SQLite 键，完整快照与摘要在同一事务内写入。切换团队或筛选流水时只读取本地缓存。

**抽取练习题**　主进程准备题库、比赛时间和成员通过记录。Python 子进程按条件筛选，排除成员已通过的题目，再从候选集中无放回抽样。主进程复核返回结果后保存批次。Python 子进程不直接访问平台或写入数据库。

<a name="zh-source"></a>

## 源码导航

[English](#en-source) · [返回顶部](#zh)

工程位于 [源码目录](源码/)。下表按开发任务列出主要入口。

| 开发任务 | 主要文件 |
| --- | --- |
| 调整页面、图表和主题 | [ui.tsx](源码/src/ui.tsx) · [ui.css](源码/src/ui.css) |
| 管理团队、同步成员与查询流水 | [team.cjs](源码/src/team.cjs) · [teams.tsx](源码/src/teams.tsx) · [teams.css](源码/src/teams.css) |
| 检查更新与制作发行包 | [update-request.cjs](源码/src/update-request.cjs) · [update-download.cjs](源码/src/update-download.cjs) · [updater.cjs](源码/src/updater.cjs) · [release.cjs](源码/release.cjs) |
| 管理窗口、托盘和进程间通信 | [main.cjs](源码/src/main.cjs) · [preload.cjs](源码/src/preload.cjs) |
| 修改账号同步、统计和历史查询 | [core.cjs](源码/src/core.cjs) · [api.cjs](源码/src/api.cjs) · [nowcoder.cjs](源码/src/nowcoder.cjs) |
| 区分个人参赛记录、公开赛程和开赛提醒 | [contests.cjs](源码/src/contests.cjs) · [contest-feed.cjs](源码/src/contest-feed.cjs) · [reminders.cjs](源码/src/reminders.cjs) |
| 调整抽题流程、筛选条件和抽样算法 | [picker.cjs](源码/src/picker.cjs) · [worker.py](源码/picker/worker.py) · [algorithm.py](源码/picker/algorithm.py) |
| 维护模板编辑与 ZIP 导出 | [repo.cjs](源码/src/repo.cjs) |
| 维护本地存储和数据迁移 | [store.cjs](源码/src/store.cjs) · [location.cjs](源码/src/location.cjs) |

项目使用 esbuild 编译主进程、预加载脚本和界面，使用 NSIS 生成 Windows 安装包。开发环境、测试和打包步骤见 [构建指南](源码/BUILD.md)。[自动化测试](源码/tests/) 使用[合成数据](源码/fixtures/)验证同步、抽题和文件操作等行为。

<a name="zh-project"></a>

## 项目信息

[English](#en-project) · [返回顶部](#zh)

[更新日志](UPDATELOG.md) · [第三方组件与数据来源](THIRD_PARTY.md#zh)

XCPC Hub 的自有代码采用 [MIT 许可证](LICENSE)。

---

<a name="en"></a>

# XCPC Hub v1.3.2

[简体中文](#zh) · **English**　|　[Third-party notices](THIRD_PARTY.md#en)

XCPC Hub is a Windows desktop app for competitive programming. Track your practice on Codeforces, AtCoder and Nowcoder, review contest results and pick problems that nobody on your team has solved.

**New in v1.3.2** — A banner announces newer stable versions in the main window. If GitHub rate-limits the API, manual preview checks fall back to the public releases page. [How updates work](#en-updates) · [Changelog in Chinese](UPDATELOG.md)

<a name="en-features"></a>

## Features

[简体中文](#zh-features) · [Back to top](#en)

- **Teams** — Manage rosters, sync public profiles in batches and compare rating histories, submissions and contest results.
- **Practice history** — Track daily submissions and first solves. Filter by platform or verdict and click a title to open the original problem.
- **Contests** — Explore rating changes, browse upcoming contests and subscribe to reminders.
- **CF Random Picker** — Filter Codeforces problems by difficulty, contest date and tags. Exclude problems solved by any participant.
- **Code templates** — Search and edit files in a local folder with syntax highlighting, then export them as a ZIP archive.

<a name="en-install"></a>

## Download and install

[简体中文](#zh-install) · [Back to top](#en)

Get the [latest Windows x64 release](https://github.com/athreeman/XCPC-HUB/releases/latest). Use the full installer for new installations and upgrades. If you are upgrading from v1.0.0, download it manually. The table lists the v1.3.2 files. For other releases, match the filenames to the version on the release page.

| File | Purpose |
| --- | --- |
| `XCPC-Hub-1.3.2-x64.exe` | Full offline installer for new installations and upgrades |
| `XCPC-Hub-Uninstaller-1.3.2-x64.exe` | Optional standalone uninstaller |
| `SHA256SUMS.txt` | SHA-256 hashes for both executables |

The executables are unsigned. Run `Get-FileHash -Algorithm SHA256 -Path .\XCPC-Hub-*.exe` in PowerShell from your download folder and compare each hash with the manifest from the same release. A matching hash checks file integrity but cannot authenticate the publisher.

The installer uses .NET Framework 4.8 to detect installed versions. It launches XCPC Hub after installation by default. Clearing that option leaves the Windows sign-in startup setting unchanged.

<a name="en-updates"></a>

## Updates

[简体中文](#zh-updates) · [Back to top](#en)

### Upgrading from v1.2.0 or v1.3.0

If the app shows a new release but cannot connect to GitHub when downloading it, open the [release page](https://github.com/athreeman/XCPC-HUB/releases/latest) in a browser and download the full installer. Save template drafts, back up your data and quit from the system tray. Run the installer and choose to keep your data. You can upgrade without uninstalling first.

### Stable update reminders

By default, stable builds start checking for updates about three seconds after launch. When a newer stable version is available, a banner at the top of the main window shows both versions. Update reminders appear only in the app. They do not trigger Windows notifications.

- **View update** (查看更新) opens **About → Version information** (关于 → 版本信息). Select **Download update** (下载更新) to start the download.
- **Later** (稍后再说) dismisses the banner for that version until you quit. On the next launch, the banner can appear again if the startup check still finds the update.

Disable **Check for stable updates at startup** (启动时检查正式版更新) under **About → Version information** to skip the startup check. Stable builds still check every 24 hours while running. You can also check manually at any time.

### Checking for previews

Select **Check for previews** (检查预览版) under **About → Version information** to find Beta and RC builds marked as prereleases. Background stable checks leave manual preview results in place. Back up your data before trying a preview.

If GitHub rate-limits the API or the API is unavailable, the app tries the public release list. **No previews available** (暂无预览版) means the check completed without finding a matching release. If the check fails, retry later or select **Open release page** (打开发布页).

### Downloading and installing updates

Starting with v1.3.1, version checks, checksum requests and downloads use Windows system proxy settings. If only your browser extension uses a proxy, check whether Windows can reach GitHub and `release-assets.githubusercontent.com`. The app retries some temporary connection errors once. **Download again** (重新下载) restarts an interrupted download from the beginning.

You can monitor or cancel a download. After verification, save your drafts and select **Install now** (立即安装). The app exits and starts the installer. Choose to keep your data. Pending installers are kept only for the current session. If the GitHub API rate limit is reached, the stable update check tries the latest release page. Use **Open release page** (打开发布页) to download manually if needed.

<a name="en-start"></a>

## Getting started

[简体中文](#zh-start) · [Back to top](#en)

Enter a public account identifier in account settings. No password is required. The first sync reads your submission history. Open the overview to see your results.

For problem picking alone, add participants’ Codeforces handles directly in **CF Random Picker**. The picker maintains a separate roster.

<a name="en-sync"></a>

## Account sync

[简体中文](#zh-sync) · [Back to top](#en)

Under **Settings → Sync and data** (设置 → 同步与数据), choose how personal and team accounts refresh. The first sync and manual full resync read all available history. Subsequent syncs fetch new submissions and recheck up to 1,000 previous submissions from the last 30 days by default. Adjust the limits to 30–180 days and 300–5,000 submissions, or request full history every time.

Rechecking stops at the first limit reached. Earlier records stay available. Personal history queries accept custom date ranges independently of these limits. Platforms may return entire pages or contests, and gaps may trigger a full refresh.

<a name="en-teams"></a>

## Team practice

[简体中文](#zh-teams) · [Back to top](#en)

1. **Members** (团队 → 成员管理) — Add or import profiles with at least one account each. **Update all members** includes people without a team. You can also select members, refresh one person or choose one platform. Jobs queue by account. Track progress or cancel from the top bar even after switching pages.
2. **Teams** (团队 → 团队管理) — Create a team and add existing profiles. Members can belong to multiple teams that share cached account data. Batch updates in team management and team data apply only to the selected team. Disabling a team hides its roster until reactivation. Removing someone or deleting a team preserves global profiles. Deleting a global profile ends all memberships but retains cached platform data.
3. **Team data** (团队 → 团队数据) — The app remembers the last team locally. Switch via **Team list** (团队列表). Compare current members’ ratings by platform. Click a legend item to toggle a curve, hover over a point for contest details or click it for individual results. Drag the date handles to adjust the range by day. Select **Reset range** (重置范围) for all dates. The rating bands on the left can be collapsed. AtCoder Algorithm and Heuristic ratings appear separately.
4. **Recent contests** (最近比赛) — View the latest 10 entries for selected members or platforms, regardless of the history date filter. Click a contest for details.
5. **Team contests** (团队比赛) — Filter by member, platform, the last 7, 30 or 90 days, all time or custom dates. Open a contest to see ranks, rating changes and identifiable in-contest submissions.
6. **Submission history** (刷题流水) — Browse 50 submissions per page, newest first. Filter by member, platform, date and verdict. Click a problem to open it. Each attempt appears separately. First solves use the entire synced history.

### Import examples

CSV uses UTF-8 and the following fixed column order.

~~~csv
name,CF,AT,NC
Member A,example_cf,example_at,
Member B,,,123456
~~~

The equivalent JSON file contains an array of profiles.

~~~json
[{"name":"Member A","CF":"example_cf","AT":"example_at"},{"name":"Member B","NC":"123456"}]
~~~

Team profiles and caches stay on this computer, separate from personal accounts and picker participants. Team views read local data only. Failed or incomplete syncs preserve the last successful results. A dash means data is unavailable. A missing contest does not establish that someone skipped it.

<a name="en-privacy"></a>

## Data and privacy

[简体中文](#zh-privacy) · [Back to top](#en)

Update checks send the app version to GitHub without contest accounts, training records or templates. Downloads use GitHub and its asset delivery services.

Training records, picker batches and preferences stay local. Synced records and templates remain available offline. Back up your template folder separately from the app data.

Linking accounts, syncing profiles and picking problems send public identifiers to the relevant [data services](THIRD_PARTY.md#en). For example, AtCoder Problems receives the username when retrieving submissions. Refreshing the contest calendar also requires internet access.

<a name="en-architecture"></a>

## Architecture

[简体中文](#zh-architecture) · [Back to top](#en)

Electron hosts the main window and the floating picker. Both use React, TypeScript and CSS. The main process handles networking and files, stores records and batches in SQLite and starts a Python worker for problem selection.

~~~mermaid
flowchart TD
    A[Main window] <--> C[Preload bridge window.hub]
    B[Floating picker] <--> C
    C <-->|IPC| D[Electron main process]
    D <-->|HTTP| E[Public APIs and pages]
    D <-->|Read and write| F[SQLite and settings]
    D <-->|Read and write| G[Template folder]
    D <-->|Standard input and output| H[Python picker]
~~~

The preload bridge exposes selected operations. The main process checks the calling window and limits what the floating picker can do. Both windows share a batch, so removing or restoring a problem updates both views.

### Data flows

- **Practice records** — Platform adapters page through submissions and normalize fields. The sync service merges records by submission ID and recalculates solved counts and daily statistics. If it detects gaps, it retains the previous complete snapshot for review. The main process notifies the UI after saving new records.
- **Team accounts** — The main process deduplicates jobs by platform and account and reuses the personal sync logic. Team profiles, snapshots and summaries have separate SQLite keys. A single transaction saves each complete snapshot and summary. Switching teams and filtering submissions read the cache.
- **Problem selection** — The main process prepares problems, contest dates and participants’ solved sets. Python filters candidates and samples without replacement. The main process validates and saves the batch. The worker has no direct platform or database access.

<a name="en-source"></a>

## Source guide

[简体中文](#zh-source) · [Back to top](#en)

Browse the [source directory](源码/) or start with the files below.

| Task | Entry points |
| --- | --- |
| UI, charts and themes | [ui.tsx](源码/src/ui.tsx) · [ui.css](源码/src/ui.css) |
| Teams, member sync and submission history | [team.cjs](源码/src/team.cjs) · [teams.tsx](源码/src/teams.tsx) · [teams.css](源码/src/teams.css) |
| Updates and release packaging | [update-request.cjs](源码/src/update-request.cjs) · [update-download.cjs](源码/src/update-download.cjs) · [updater.cjs](源码/src/updater.cjs) · [release.cjs](源码/release.cjs) |
| Windows, system tray and IPC | [main.cjs](源码/src/main.cjs) · [preload.cjs](源码/src/preload.cjs) |
| Account sync, statistics and history | [core.cjs](源码/src/core.cjs) · [api.cjs](源码/src/api.cjs) · [nowcoder.cjs](源码/src/nowcoder.cjs) |
| Contest results, calendar and reminders | [contests.cjs](源码/src/contests.cjs) · [contest-feed.cjs](源码/src/contest-feed.cjs) · [reminders.cjs](源码/src/reminders.cjs) |
| Problem filters and sampling | [picker.cjs](源码/src/picker.cjs) · [worker.py](源码/picker/worker.py) · [algorithm.py](源码/picker/algorithm.py) |
| Template editor and ZIP export | [repo.cjs](源码/src/repo.cjs) |
| Local storage and migration | [store.cjs](源码/src/store.cjs) · [location.cjs](源码/src/location.cjs) |

esbuild bundles the main process, preload script and UI. NSIS builds the Windows installer. See the [build guide](源码/BUILD.md) for setup, tests and packaging. The [automated tests](源码/tests/) use [synthetic fixtures](源码/fixtures/) to exercise syncing, problem selection and file operations.

<a name="en-project"></a>

## Project information

[简体中文](#zh-project) · [Back to top](#en)

[Changelog in Chinese](UPDATELOG.md) · [Third-party software and data sources](THIRD_PARTY.md#en)

XCPC Hub’s original code is available under the [MIT License](LICENSE).

[简体中文](#zh) · [English](#en)
