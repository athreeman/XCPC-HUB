# 在 Windows 上构建 XCPC Hub

请保留项目根目录的 `LICENSE` 和 `THIRD_PARTY.md`。打包时会将两份文件和随应用分发的 JavaScript 依赖许可写入 `resources/NOTICES.txt`。

## 准备环境

使用 Windows x64、Node.js 24、Python 3.12（含 pip）和 PowerShell，确保可从命令行使用 `tar.exe`、`curl.exe`。以下命令均在本文件所在的 `源码` 目录执行。

```powershell
npm.cmd ci
.\prepare.ps1
npm.cmd run check
npm.cmd test
```

首次准备会联网下载并校验 Electron、嵌入式 Python、NSIS 和解压工具，再安装锁定版本的 Python 依赖。测试使用内置 Python 与本地合成数据。测试样本说明见 [fixtures/README.md](fixtures/README.md)。

## 运行和打包

- `npm.cmd run dev` 构建并启动开发版。开发版与安装版可能使用相同的本机数据，请先退出正在运行的 XCPC Hub。涉及迁移或清除的测试请使用隔离账户。
- `npm.cmd run dist:win` 使用 React 生产模式构建界面并生成安装包，输出到当前目录下的 `release\`。
- `.\clean.ps1` 在 `runtime\` 下创建独立工程副本，从安装依赖开始执行检查、测试和打包，然后将安装包复制回当前目录下的 `release\`。它会保留构建副本。

独立卸载工具需单独编译。以下命令将两个程序和校验文件整理到项目根目录的 `release\`，会替换同名文件。

```powershell
.\runtime\nsis\makensis.exe /INPUTCHARSET UTF8 uninstall-tool.nsi
if ($LASTEXITCODE) { throw 'NSIS failed' }
$version = (Get-Content package.json -Raw | ConvertFrom-Json).version
$installer = "XCPC-Hub-$version-x64.exe"
$tool = 'XCPC Hub 一键卸载.exe'
New-Item -ItemType Directory -Path ..\release -Force | Out-Null
Copy-Item -LiteralPath "release\$installer" -Destination ..\release -Force
Move-Item -LiteralPath "..\$tool" -Destination ..\release -Force
$lines = foreach ($name in $installer, $tool) {
    $hash = Get-FileHash -LiteralPath "..\release\$name" -Algorithm SHA256 -ErrorAction Stop
    $hash.Hash.ToLowerInvariant() + '  ' + $name
}
[IO.File]::WriteAllLines((Join-Path $PWD '..\release\SHA256SUMS.txt'), $lines, [Text.UTF8Encoding]::new($false))
```

## 源码导航

| 目录或文件 | 内容 |
| --- | --- |
| `src/main.cjs`、`src/preload.cjs` | 窗口、托盘及跨进程调用 |
| `src/ui.tsx`、`src/ui.css` | 主界面、抽题浮窗与主题 |
| `src/core.cjs`、`src/api.cjs`、`src/nowcoder.cjs` | 账号同步、提交与统计 |
| `src/contest-feed.cjs`、`src/reminders.cjs` | 赛程与通知 |
| `src/picker.cjs`、`picker/` | 题库、成员记录、筛选与随机抽样 |
| `src/repo.cjs` | 模板仓库与 ZIP 导出 |
| `src/store.cjs`、`src/location.cjs` | 本地存储与迁移 |
