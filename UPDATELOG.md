<h1 align="center">XCPC Hub 更新日志</h1>
<p align="center"><sub><a href="#zh">简体中文</a>　·　<a href="#en">English</a></sub></p>

<a name="zh"></a>

## v1.3.2 · 预览版检查与应用内更新提醒

### 修复预览版检查失败

- 修复 GitHub API 限流时「检查预览版」直接报错的问题。应用会尝试从公开发布列表查找标记为预发布的 Beta 和 RC 版本。
- 查询成功但没有符合条件的版本时显示「暂无预览版」。如果仍无法获取列表，可点击「打开发布页」手动查看。
- 后台正式版检查不再覆盖手动查询的预览版结果。

### 正式版更新提醒

- 启用启动检查后，发现更高正式版时，主窗口顶部会显示当前版本和可用版本。点击「查看更新」进入版本信息页，下载和安装均需手动确认。
- 选择「稍后再说」后，同一版本在本次运行期间不再提醒。下次启动检查仍发现该版本时会再次提醒。更新提醒仅在应用内显示。
- 可在「关于 → 版本信息」关闭启动检查。正式版连续运行期间仍会每 24 小时检查一次。

### 文档与升级

README、更新日志和第三方说明均支持通过标题下方的语言链接切换中英文。

从 v1.3.1 升级时，打开「关于 → 版本信息」，点击「检查正式版更新」。如需手动升级，请下载完整安装包，保存模板草稿、备份数据并从托盘退出程序，运行安装包时选择保留数据。

| 文件 | 用途 |
| --- | --- |
| `XCPC-Hub-1.3.2-x64.exe` | Windows x64 完整安装及升级 |
| `XCPC-Hub-Uninstaller-1.3.2-x64.exe` | 可选独立卸载工具 |
| `SHA256SUMS.txt` | 两个程序的 SHA-256 校验值 |

## v1.3.1 · 修复系统代理环境下的更新下载

- 修复部分用户能看到新版说明，却无法下载校验清单或安装包的问题。版本检查与下载现在统一使用 Electron 的系统网络设置。
- 对连接重置等临时错误，在收到响应前自动重试一次。连接失败时提示检查系统代理，并在日志中记录网络错误码。
- 继续逐次检查附件跳转地址，并在安装前核对文件大小和 SHA-256。

### 升级说明

若旧版无法在线下载，请用浏览器下载完整安装包，保存草稿并备份数据，从托盘退出后运行安装包，升级时选择保留数据。修复将在安装 v1.3.1 后生效。

| 文件 | 用途 |
|---|---|
| `XCPC-Hub-1.3.1-x64.exe` | Windows x64 完整安装及升级 |
| `XCPC-Hub-Uninstaller-1.3.1-x64.exe` | 可选独立卸载工具 |
| `SHA256SUMS.txt` | 两个程序的 SHA-256 校验值 |

## v1.3.0 · 团队训练与成员比赛记录

### 团队训练

- 新增「团队」入口，支持建立全局成员档案、搜索和编辑成员、粘贴名单及导入 CSV 或 JSON。每名成员至少绑定一个公开账号，可加入多支团队。
- 团队支持创建、改名、停用、恢复和删除。停用时隐藏名单，删除团队保留成员档案。再次进入团队数据时恢复上次查看的有效团队。
- 支持按平台、成员或勾选的名单批量更新。顶部「更新全部成员」包含未入队成员。切换页面后仍可查看进度或取消，取消和失败时保留上次完整数据。
- 在同一平台对比成员 Rating，按日期调整范围，点击评分点查看个人历史。AtCoder 的 Algorithm 和 Heuristic 分开展示。
- 刷题流水支持按成员、平台、日期与判题结果组合筛选，每页 50 条。重复提交逐条展示，按已同步历史标记首次通过。
- 「最近比赛」显示最近 10 条参赛记录。「团队比赛」支持按时间范围筛选，点击比赛查看排名、通过数、评分变化和可确认的赛时提交。缺失数据用「—」表示。

- 新增已同步账号更新规则，支持全量查询或按时间和条数回查，默认 30 天、1000 条，条数可设为 300–5000。首次同步查询全部历史。
- 取消个人历史查询的跨度限制，Codeforces 增量同步按回查范围调整分页大小。

### 界面与交互

- 个人和团队 Rating 图支持收起分段表、悬停查看比赛详情。修正个人曲线滑块错位和非负评分出现负刻度的问题。
- 优化深浅主题、选中与悬停状态、成员列表和窄窗口布局。同步详情按需展开，日志可按时间、级别和来源阅读，并保留原文入口。

### 安装与升级

从 v1.2.0 可在「关于 → 版本信息」检查正式版更新。请先保存模板草稿并备份数据，升级时选择保留数据。安装完成后默认启动应用，此选项与 Windows 登录自启相互独立。

| 发行附件 | 用途 |
| --- | --- |
| `XCPC-Hub-1.3.0-x64.exe` | Windows x64 完整安装及升级 |
| `XCPC-Hub-Uninstaller-1.3.0-x64.exe` | 可选独立卸载工具 |
| `SHA256SUMS.txt` | 两个程序的 SHA-256 校验值 |

两个程序均未签名。手动下载后可用 PowerShell 的 `Get-FileHash -Algorithm SHA256` 核对文件完整性。

## v1.2.0 · 联网更新与安装升级

### 软件更新

- 在「关于 → 版本信息」查看当前渠道、检查时间、可用版本和更新说明，无需等待竞赛平台数据加载。
- 正式版更新说明支持 Markdown 标题、列表、表格及代码块。
- 新增「启动时检查正式版更新」开关，默认开启。关闭后仍可手动检查，连续运行每满 24 小时仍检查一次正式版。预览版仅手动查询，Beta 和 RC 均标明预览版。
- 支持下载进度、取消、重试及 SHA-256 校验。下载与安装分开确认，校验失败时阻止安装。
- 联网更新内置于「关于 → 版本信息」。正式版接口受限时自动尝试 GitHub 最新正式发布页。

### 安装与兼容性

- 统一应用显示版本、安装包和卸载工具文件名、系统应用列表及升级提示的版本来源。
- 升级识别支持正式版、Beta 和 RC。更新页面不提供降级，手动回滚前请备份数据。
- v1.0.0 用户请手动下载完整安装包。先保存模板草稿并从托盘退出，运行安装程序后选择保留数据。

### 发行附件

| 文件 | 用途 |
| --- | --- |
| `XCPC-Hub-1.2.0-x64.exe` | 完整安装包，支持离线安装和升级 |
| `XCPC-Hub-Uninstaller-1.2.0-x64.exe` | 可选独立卸载工具 |
| `SHA256SUMS.txt` | 上述两个程序的 SHA-256 校验值 |

程序未签名。手动下载后可在下载目录运行 PowerShell 命令 `Get-FileHash -Algorithm SHA256 -Path .\XCPC-Hub-*.exe`，与同一发行页的清单逐项比对。哈希用于检查文件完整性，不能验证发布者身份。安装版本识别组件使用 Windows .NET Framework 4.8。

## v1.0.0 · 首个正式版

XCPC Hub 是一款面向 Windows 的算法竞赛数据统计与训练辅助软件。绑定 Codeforces、AtCoder 和牛客竞赛账号后，可以在同一处查看训练进度、参赛记录和近期赛程。

### 账号与同步

- 支持绑定 Codeforces、AtCoder 和牛客竞赛公开账号，无需提供密码；首次同步会读取历史提交并更新训练统计。
- 可为各平台分别设置启动刷新和定时同步，也可手动执行全量校准。

### 训练统计

- 在总览中查看各平台的提交量和通过题数，按平台查看 Rating 走势及每场比赛的评分变化。
- 通过每日热力图回顾训练频率，悬停查看当天的提交次数和新增通过题数。
- 按日期查询历史提交，点击题目即可打开原题页面。

### 比赛与提醒

- 按平台浏览近期比赛，查看本地开赛时间、比赛时长和倒计时。
- 订阅比赛后，软件会在开赛前 10 分钟发送 Windows 通知。关闭主窗口后可保持托盘运行，完全退出后无法发送提醒。

### Codeforces 随机抽题

- 按 Rating、比赛时间和题目标签筛选，支持中文搜索标签，可选择匹配任一或全部标签。
- 单独管理参训成员名单，抽题时排除任一成员已经通过的题目。同一批次不会抽到重复题目。
- 通过主窗口或独立浮窗抽题，点击题名打开原题。支持隐藏标签、移除题目和撤销误删。

### 模板仓库

- 将本地文件夹设为模板仓库，直接搜索、编辑和整理代码文件，支持语法高亮和 ZIP 导出。
- 保存时检查文件是否已被其他程序修改，避免覆盖外部改动。

### 外观与数据管理

- 支持浅色、深色和跟随系统三种外观模式。
- 可将账号数据、训练记录和设置迁移至其他本地目录，也可还原默认路径。外部模板文件需单独备份。
- 卸载时默认保留用户数据，可通过独立卸载工具选择清除。

### 数据与隐私

- 训练记录、抽题批次和设置保存在本机；离线时仍可查看已同步的数据和本地模板。
- 绑定账号、同步记录或为队伍抽题时，软件仅向相应的数据服务发送所查询的公开账号标识，无需提供密码。获取最新赛程也需要联网。

### 下载与安装

| 文件 | 用途 |
| --- | --- |
| `XCPC-Hub-1.0.0-x64.exe` | Windows x64 安装包。首次安装只需下载此文件。 |
| `XCPC-Hub-Uninstaller-1.0.0-x64.exe` | 可选的独立卸载工具。可分别选择卸载程序和清除数据，清除前请备份。 |
| `SHA256SUMS.txt` | 两个 EXE 的 SHA-256 校验值。 |

安装包和卸载工具均未进行代码签名。首次运行时 Windows 可能显示 SmartScreen 提示。可在下载目录打开 PowerShell，运行以下命令，将输出与 `SHA256SUMS.txt` 中同名文件的值逐一比对。

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath '.\XCPC-Hub-1.0.0-x64.exe', '.\XCPC-Hub-Uninstaller-1.0.0-x64.exe'
```

---

<a name="en"></a>

## v1.3.2 · Preview checks and in-app update reminders

### Preview releases

- If GitHub limits API access, the app now checks the public releases page for Beta and RC builds marked as prereleases.
- A successful check with no matching builds shows “No previews available”. If the check fails, use **Open release page** to check manually.
- Background stable checks leave manual preview results in place.

### Stable releases

- When startup checks find a newer stable release, a banner shows the installed and available versions. Select **View update** to open version information. Downloading and installing each require confirmation.
- **Later** dismisses the reminder for that version until the next launch. Update reminders appear only in the app.
- Turn off startup checks under **About → Version information**. Stable builds still check every 24 hours while running.

### Documentation and upgrades

The README, changelog and third-party notices now have language links below the title.

To upgrade from v1.3.1, select **Check for stable updates** under **About → Version information**. For a manual upgrade, download the full installer, save drafts, back up your data and quit from the system tray. Choose to keep your data when running the installer.

`XCPC-Hub-1.3.2-x64.exe` · `XCPC-Hub-Uninstaller-1.3.2-x64.exe` · `SHA256SUMS.txt`

## v1.3.1 · Update downloads through system proxies

- Version checks, checksum requests and downloads now use Electron’s system network settings. This fixes downloads that failed even when release notes appeared.
- The app retries some temporary connection errors once before receiving a response. Error messages suggest checking the proxy, and logs include network error codes.
- Redirect destinations, file sizes and SHA-256 hashes are still checked. If an older build cannot download the update, install the full package manually.

`XCPC-Hub-1.3.1-x64.exe` · `XCPC-Hub-Uninstaller-1.3.1-x64.exe` · `SHA256SUMS.txt`

## v1.3.0 · Team practice and contest history

- Create profiles, paste rosters or import CSV and JSON. A member can join multiple teams. Disable and restore teams without losing profiles.
- Sync by platform, member or selection. **Update all members** includes people without a team. Track progress and cancel across pages.
- Compare ratings by platform, adjust the date range and inspect individual results. AtCoder Algorithm and Heuristic ratings appear separately.
- Filter submissions by member, platform, date and verdict. Each page shows 50 attempts. First solves use the full synced history.
- Review the latest 10 contest entries or filter team contests by date to inspect ranks, rating changes and in-contest submissions.
- Refresh all history or recheck up to 1,000 old submissions from the last 30 days by default. Personal history queries no longer have a date-span limit. Codeforces pagination adapts to the recheck range.
- Improved rating charts, date sliders, dark and light themes, narrow layouts and log filters.

`XCPC-Hub-1.3.0-x64.exe` · `XCPC-Hub-Uninstaller-1.3.0-x64.exe` · `SHA256SUMS.txt`

## v1.2.0 · Online updates and upgrades

- **About → Version information** shows the channel, last check, available version and release notes independently of account sync. Stable release notes support Markdown.
- Stable checks run at startup by default and every 24 hours while running. The latest release page provides a fallback when the API is unavailable.
- Downloads support progress, cancellation, retry and SHA-256 verification. Verification failures block installation.
- The app, installer, uninstaller and Windows app list use a common version source. Upgrade detection supports stable, Beta and RC builds. Back up data before a manual rollback.
- Users upgrading from v1.0.0 should download the full installer manually and keep existing data.

`XCPC-Hub-1.2.0-x64.exe` · `XCPC-Hub-Uninstaller-1.2.0-x64.exe` · `SHA256SUMS.txt`

## v1.0.0 · First stable release

- Link public Codeforces, AtCoder and Nowcoder accounts without passwords. Sync on startup, on a schedule or manually.
- Review daily submissions, first solves, ratings and contest results. Filter history by date and open original problems.
- Browse upcoming contests in local time. Windows reminders arrive ten minutes before subscribed contests while the app or tray is running.
- Filter Codeforces problems by rating, date and tags. Exclude problems solved by any participant, draw without replacement and manage a shared batch in the main window or floating picker.
- Search, edit and export local templates as ZIP files. External change checks help prevent accidental overwrites.
- Choose light, dark or system appearance. Move local records and settings to another folder. Back up external templates separately. Uninstalling preserves data by default.
- Synced data and templates remain available offline. Account queries send public identifiers to the relevant services.

`XCPC-Hub-1.0.0-x64.exe` · `XCPC-Hub-Uninstaller-1.0.0-x64.exe` · `SHA256SUMS.txt`
