# XCPC Hub

XCPC Hub 是一款面向 Windows 的算竞数据统计软件。你可以在同一个窗口查看 Codeforces、AtCoder 和牛客竞赛的训练记录，跟踪比赛表现，也可以和队友一起挑选练习题。

## 核心功能

- **训练统计**　查看每天提交了多少次、首次通过了多少道题，按平台和判题结果筛选记录，点击题名回到原题。
- **比赛记录与提醒**　沿着 Rating 曲线回顾每场比赛的表现，查看近期赛程并订阅开赛提醒。
- **随机抽题**　按难度、比赛时间和标签筛选 Codeforces 题目。组队训练时，可以排除任一队员已经通过的题目。
- **模板仓库**　用本地文件夹管理代码模板，支持搜索、语法高亮、编辑和 ZIP 导出。

## 下载与安装

前往 [GitHub Releases](https://github.com/athreeman/XCPC-HUB/releases/latest) 下载 Windows x64 版本。首次安装请选择完整安装包。v1.0.0 用户首次升级请手动下载完整安装包。

| 文件 | 用途 |
| --- | --- |
| `XCPC-Hub-1.2.0-x64.exe` | 完整安装包，支持离线安装和升级 |
| `XCPC-Hub-Uninstaller-1.2.0-x64.exe` | 可选独立卸载工具 |
| `SHA256SUMS.txt` | 上述两个程序的 SHA-256 校验值 |

程序未签名。手动下载后可在下载目录运行 PowerShell 命令 `Get-FileHash -Algorithm SHA256 -Path .\XCPC-Hub-*.exe`，与同一发行页的清单逐项比对。哈希用于检查文件完整性，不能验证发布者身份。安装版本识别组件使用 Windows .NET Framework 4.8。

## 软件更新

从 v1.2.0 起，正式版默认在启动时检查更新。你可以在 **关于 → 版本信息** 关闭「启动时检查正式版更新」。该开关只影响启动检查，连续运行期间每 24 小时仍检查一次正式版。正式版更新说明支持 Markdown 排版。预览版不会自动检查。进入 **关于 → 版本信息** 可手动检查正式版或预览版，查看发行说明。试用预览版前建议备份数据。

确认下载后可查看进度或取消。校验通过后，先保存模板草稿，再点击“立即安装”。程序将退出并启动安装向导，升级时选择保留数据。待安装文件只保留到本次运行结束。正式版查询接口受限时，应用会自动尝试 GitHub 最新正式发布页。若仍无法连接，可通过“打开发布页”获取完整安装包。

## 开始使用

从项目的 Releases 页面下载 Windows x64 安装包。安装后，在账号设置中填入要同步的平台公开账号，无需提供密码。首次同步会读取历史提交，完成后即可在总览查看统计。

如果只想和队友抽题，在 **CF Random Picker** 中添加参与训练的 Codeforces Handle 即可。抽题名单与统计账号分开管理。

## 数据与隐私

检查更新会向 GitHub Releases API 请求公开发行信息，下载时访问 GitHub 及其附件分发服务。应用内检查请求包含软件版本，不附带竞赛账号、训练记录或模板内容。

训练记录、抽题批次和设置保存在本机。离线时仍可查看已同步的数据和本地模板。模板文件由你选定的文件夹管理，备份应用数据时请单独备份模板。

绑定账号、同步记录或为队伍抽题时，软件会将所查询的公开账号标识发送给相应的[数据服务](THIRD_PARTY.md)。例如，查询 AtCoder 提交记录会向 AtCoder Problems 发送用户名。获取最新赛程也需要联网。

## 程序架构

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

### 两条主要数据流

**同步训练记录**　主进程统一调度网络请求，各平台适配模块分页读取提交记录，并将不同平台的字段转换为统一格式。同步服务按提交 ID 合并记录，重新计算通过题数和每日统计。遇到分页缺口时，程序会保留上次完整记录，等待用户处理。新数据写入本地数据库后，主进程通知界面刷新。

**抽取练习题**　主进程准备题库、比赛时间和成员通过记录。Python 子进程按条件筛选，排除成员已通过的题目，再从候选集中无放回抽样。主进程复核返回结果后保存批次。Python 子进程不直接访问平台或写入数据库。

## 源码导航

工程位于 [源码目录](源码/)。下表按开发任务列出主要入口。

| 开发任务 | 主要文件 |
| --- | --- |
| 调整页面、图表和主题 | [ui.tsx](源码/src/ui.tsx) · [ui.css](源码/src/ui.css) |
| 管理窗口、托盘和进程间通信 | [main.cjs](源码/src/main.cjs) · [preload.cjs](源码/src/preload.cjs) |
| 修改账号同步、统计和历史查询 | [core.cjs](源码/src/core.cjs) · [api.cjs](源码/src/api.cjs) · [nowcoder.cjs](源码/src/nowcoder.cjs) |
| 区分个人参赛记录、公开赛程和开赛提醒 | [contests.cjs](源码/src/contests.cjs) · [contest-feed.cjs](源码/src/contest-feed.cjs) · [reminders.cjs](源码/src/reminders.cjs) |
| 调整抽题流程、筛选条件和抽样算法 | [picker.cjs](源码/src/picker.cjs) · [worker.py](源码/picker/worker.py) · [algorithm.py](源码/picker/algorithm.py) |
| 维护模板编辑与 ZIP 导出 | [repo.cjs](源码/src/repo.cjs) |
| 维护本地存储和数据迁移 | [store.cjs](源码/src/store.cjs) · [location.cjs](源码/src/location.cjs) |

项目使用 esbuild 编译主进程、预加载脚本和界面，使用 NSIS 生成 Windows 安装包。开发环境、测试和打包步骤见 [构建指南](源码/BUILD.md)。[自动化测试](源码/tests/) 使用[合成数据](源码/fixtures/)验证同步、抽题和文件操作等行为。

## 项目信息

[更新日志](UPDATELOG.md) · [第三方组件与数据来源](THIRD_PARTY.md)

XCPC Hub 的自有代码采用 [MIT 许可证](LICENSE)。
