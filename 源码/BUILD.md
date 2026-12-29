# 在 Windows 上构建 XCPC Hub

请保留项目根目录的 `LICENSE` 和 `THIRD_PARTY.md`。打包时会将两份文件和随应用分发的 JavaScript 依赖许可写入 `resources/NOTICES.txt`。

## 准备环境

使用 Windows x64、Node.js 24、Python 3.12（含 pip）和 PowerShell，确保可从命令行使用 `tar.exe`、`curl.exe`。以下命令均在本文件所在的 `源码` 目录执行。

```powershell
npm.cmd ci
.\prepare.ps1
npm.cmd run build
npm.cmd run check
npm.cmd test
```

首次准备会联网下载并校验 Electron、嵌入式 Python、NSIS 和解压工具，再安装锁定版本的 Python 依赖。测试使用内置 Python 与本地合成数据。测试样本说明见 [fixtures/README.md](fixtures/README.md)。

## 运行和打包

- `npm.cmd run dev` 构建并启动开发版。开发版与安装版可能使用相同的本机数据，请先退出正在运行的 XCPC Hub。涉及迁移或清除的测试请使用隔离账户。
- `npm.cmd run dist:win` 使用 React 生产模式构建界面并生成安装包，输出到当前目录下的 `release\`。
- `.\clean.ps1` 在 `runtime\` 下创建独立工程副本，从安装依赖开始执行检查、测试和打包，然后将安装包复制回当前目录下的 `release\`。它会保留构建副本。

## 生成发行附件

需要 Windows x64 的 .NET Framework 4.8 和 Framework64 下的 csc.exe。使用 package.json 的 version 字段并同步 package-lock.json 顶层和根项目版本。允许 X.Y.Z、X.Y.Z-beta.N、X.Y.Z-rc.N，各数字段最多九位，无多余前导零。

在源码目录运行 npm.cmd run release。命令编译生产应用、版本比较工具和两个发行程序，并在上一级 release 目录生成两个 EXE 与 SHA256SUMS.txt。同名附件会被替换。检查与测试需独立执行。单独构建卸载工具可使用 npm.cmd run dist:uninstaller。重新生成附件后需同步更新哈希。

### 版本与发布渠道

| 渠道 | package.json 版本示例 | GitHub 标签示例 | GitHub Pre-release |
| --- | --- | --- | --- |
| 正式版 | `1.3.2` | `v1.3.2` | 不勾选 |
| Beta | `1.3.2-beta.1` | `v1.3.2-beta.1` | 勾选 |
| RC | `1.3.2-rc.1` | `v1.3.2-rc.1` | 勾选 |

启动检查与定时检查只查询正式版。预览版由用户手动查询。GitHub API 不可用时，正式版检查会访问最新正式发布页，预览版检查通过 `src/update-list.cjs` 读取公开发布列表中的标签及预发布标识。

发布前维护根目录 `UPDATELOG.md`，标题格式为 `## v1.3.2 · 本版主题`，正文列出两个 EXE 的准确文件名。完整构建会提取对应章节并覆盖 `release/UPDATELOG.md`。将该文件的内容用作 GitHub Release 正文，上传同一批次的完整安装包、独立卸载工具和 `SHA256SUMS.txt`，保留原文件名。

`README.md` 和 `THIRD_PARTY.md` 各自包含中英文内容。更新版本时同步维护两种语言的文件名、使用说明和数据来源，保留历史版本说明与许可原文。安装版的 `resources/NOTICES.txt` 在打包时生成，后续编辑仓库文档不会改动已生成的安装包。

## Git 提交范围

仓库根目录包含 README.md、UPDATELOG.md、LICENSE、THIRD_PARTY.md 和源码目录。提交程序源码、资源、构建脚本、锁文件、测试和合成样本。在根目录使用 `git status --short` 和 `git add --dry-run .` 查看变更范围。运行时、依赖、构建输出、开发资料、用户数据和发行附件均由忽略规则排除。发行附件单独上传至对应的 GitHub Release。

## 源码导航

| 目录或文件 | 内容 |
| --- | --- |
| `src/team.cjs`、`src/teams.tsx`、`src/teams.css` | 团队档案、同步、成员统计及管理界面 |
| `src/main.cjs`、`src/preload.cjs` | 窗口、托盘及跨进程调用 |
| `src/ui.tsx`、`src/ui.css` | 主界面、抽题浮窗与主题 |
| `src/core.cjs`、`src/api.cjs`、`src/nowcoder.cjs` | 账号同步、提交与统计 |
| `src/contest-feed.cjs`、`src/reminders.cjs` | 赛程与通知 |
| `src/picker.cjs`、`picker/` | 题库、成员记录、筛选与随机抽样 |
| `src/repo.cjs` | 模板仓库与 ZIP 导出 |
| `src/store.cjs`、`src/location.cjs` | 本地存储与迁移 |
