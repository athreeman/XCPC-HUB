<a name="zh"></a>

# XCPC Hub 第三方组件与数据来源

**简体中文** · [English](#en)　|　[返回项目介绍](README.md#zh)

XCPC Hub 自有代码采用 [MIT 许可证](LICENSE)。下列第三方代码和组件沿用各自的许可。引用数据服务不代表相关平台参与开发、赞助或认可本项目。

<a name="zh-notes"></a>

## 更新说明的解析与显示

[English](#en-notes) · [返回顶部](#zh)

应用使用 [Marked](https://github.com/markedjs/marked) 解析 Markdown，使用 [DOMPurify](https://github.com/cure53/DOMPurify) 过滤 HTML。许可文本随安装包收录于 resources/NOTICES.txt。

<a name="zh-picker"></a>

## 抽题代码

[English](#en-picker) · [返回顶部](#zh)

XCPC Hub 的 Codeforces 抽题功能改编自 [s7win99/cf-random-picker](https://github.com/s7win99/cf-random-picker) 的 `main.py`。

- `源码/picker/algorithm.py` 改编了题目标识函数 `problem_key` 和难度、标签匹配函数 `match_problem`。
- `源码/picker/worker.py` 参考 `get_all_problems` 和 `pick_unsolved_problems` 实现题型与评分筛选、已通过题目排除及无放回抽样。XCPC Hub 主进程负责网络请求和结果复核。

Copyright (c) 2026 s7win99。项目维护者于 2026-12-29 在 [Issue #1](https://github.com/s7win99/cf-random-picker/issues/1) 获得作者授权。[上游 MIT 许可记录](https://github.com/s7win99/cf-random-picker/commit/86662758de267418491fb08ad4d74e002b62d30c)，许可全文见[附录 B](#license-b)。

<a name="zh-references"></a>

## 参考项目

[English](#en-references) · [返回顶部](#zh)

以下项目仅用于了解功能设计、公开接口和字段含义，未复制其源代码。表中许可信息按参考时的记录列出。

| 项目 | 链接 | 许可 | 使用情况 |
|---|---|---|---|
| zhongyuwei/cp-competitions | https://github.com/zhongyuwei/cp-competitions | 无 LICENSE | 仅思路参考，未复制代码 |
| ZF3373/icpc-workbench | https://github.com/ZF3373/icpc-workbench | GPL-3.0-only | 仅参考接口路径与字段名称，相关适配代码为独立重写，未复制源代码 |
| Dddddduo/acm-grade2（上游 Bhu-Acm/acm-grade2） | https://github.com/Dddddduo/acm-grade2 （上游 https://github.com/Bhu-Acm/acm-grade2） | 均无 LICENSE | 仅参考接口参数与字段名称，未复制源代码 |
| Gerchart-GXT/acm-training-monitor | https://github.com/Gerchart-GXT/acm-training-monitor | 无 LICENSE | 仅参考牛客 calendar 接口与抓取组织思路，未复制源代码 |

<a name="zh-services"></a>

## 数据服务与官方接口

[English](#en-services) · [返回顶部](#zh)

| 来源 | 链接 | 性质 / 许可 | 使用方式 |
|---|---|---|---|
| Codeforces 官方 API | https://codeforces.com/apiHelp | 官方公开 API | 读取公开的题目、比赛、提交与评分数据；遵守 API 使用规则与请求限速。与 Codeforces 无关联，未获其赞助或认可 |
| AtCoder 官网 | https://atcoder.jp | 官方公开页面 | 读取公开用户资料、比赛列表与比赛页面信息。与 AtCoder 无关联，未获其赞助或认可 |
| Kenkoooo AtCoder Problems | https://github.com/kenkoooo/AtCoderProblems | MIT License（Copyright (c) 2019 kenkoooo） | 仅调用公开 API（`atcoder-api/v3/user/submissions`、`resources/contests.json`、`contest-problem.json`），未复制其源代码；按其 API 文档要求，请求间隔大于 1 秒。许可全文见[附录 A](#license-a) |
| 牛客网 | https://ac.nowcoder.com | 站内公开页面 / 接口 | 读取公开的评分、比赛与提交信息（包括 `rating-basic`、`contest-joined-history`、`status-list`、`vip-index`、`calendar` 等）；不收集密码、提交代码或登录令牌。与牛客网无关联，未获其赞助或认可。牛客适配为独立实现，未复制第三方开源项目源码 |

### GitHub 更新服务

应用通过 [GitHub Releases API](https://api.github.com/repos/athreeman/XCPC-HUB/releases) 查询公开版本及更新说明。接口受限时，正式版检查会尝试访问[最新正式发布页](https://github.com/athreeman/XCPC-HUB/releases/latest)，预览版检查会尝试读取[公开发布列表](https://github.com/athreeman/XCPC-HUB/releases)。用户确认下载后，应用从 GitHub 及其附件分发服务获取校验清单和安装包。

更新请求包含应用版本，不附带竞赛账号、训练记录或模板内容。正式版提醒由应用在本机生成。

<a name="zh-components"></a>

## 第三方依赖与组件

[English](#en-components) · [返回顶部](#zh)

### 运行时与打包内容

以下版本对应 v1.3.2，依赖清单见 `源码/package-lock.json` 和 `源码/requirements.txt`。

| 组件 | 版本 | 许可 | 说明 |
|---|---|---|---|
| Electron | 41.0.0 | MIT License | 运行时外壳，自带 Chromium、Node.js 与 SQLite；许可文件位于安装根目录 LICENSE 与 LICENSES.chromium.html |
| SQLite | 随 Electron 内置 | 公共领域 | 本地数据存储 |
| Python | 3.12.10 | PSF License | 嵌入式运行时，许可保存在 `resources/python/LICENSE.txt` |
| requests | 2.32.5 | Apache-2.0 | Python 依赖 |
| urllib3 | 2.6.3 | MIT | Python 依赖 |
| certifi | 2025.11.12 | MPL-2.0 | Python 依赖 |
| charset-normalizer | 3.4.4 | MIT | Python 依赖 |
| idna | 3.11 | BSD-3-Clause | Python 依赖 |
| React | 19.2.4 | MIT | 界面框架 |
| React DOM | 19.2.4 | MIT | 界面渲染 |
| scheduler | 0.27.0 | MIT | React 任务调度 |
| lucide-react | 0.563.0 | ISC，部分图标源自 Feather（MIT） | 界面图标 |
| highlight.js | 11.11.1 | BSD-3-Clause | 代码高亮 |
| adm-zip | 0.5.16 | MIT | ZIP 读写 |
| Marked | 15.0.12 | MIT | 解析更新说明中的 Markdown |
| DOMPurify | 3.5.2 | MPL-2.0 或 Apache-2.0 | 过滤更新说明中的 HTML |

Python 依赖的许可文件见相应 dist-info；项目许可、本说明和打包的 JavaScript 依赖许可文本随安装版 `resources/NOTICES.txt` 分发。

### 构建工具

| 组件 | 版本 | 许可 | 用途 |
|---|---|---|---|
| esbuild | 0.27.3 | MIT | 打包前端与主进程代码 |
| TypeScript | 5.9.3 | Apache-2.0 | 类型检查与转译 |
| Prettier | 3.6.2 | MIT | 代码格式化 |
| rcedit | 5.0.2 | MIT | 打包时写入应用图标资源 |

构建脚本使用 7zip-bin 解压构建资源，并使用 NSIS 生成 Windows 安装程序和独立卸载工具。

Pillow 仅在可选的图标重生成步骤中使用，不是运行、正常构建或安装依赖，也不随安装包分发。应用图标素材来自用户提供的 `XCPC-Hub-Logo.png`；`src/tagLabels.json` 为本项目自行整理的界面文案。

---

<a name="en"></a>

# XCPC Hub third-party software and data sources

[简体中文](#zh) · **English**　|　[Back to README](README.md#en)

XCPC Hub’s original code is distributed under the [MIT License](LICENSE). Third-party code and components retain their own licenses. Listing a data service does not imply that its operator contributed to, sponsored or endorsed XCPC Hub.

<a name="en-notes"></a>

## Rendering release notes

[简体中文](#zh-notes) · [Back to top](#en)

[Marked](https://github.com/markedjs/marked) parses Markdown and [DOMPurify](https://github.com/cure53/DOMPurify) sanitizes the resulting HTML. The installer includes both license texts in `resources/NOTICES.txt`.

<a name="en-picker"></a>

## Problem picker

[简体中文](#zh-picker) · [Back to top](#en)

The Codeforces picker adapts parts of `main.py` from [s7win99/cf-random-picker](https://github.com/s7win99/cf-random-picker).

- `源码/picker/algorithm.py` adapts `problem_key` for problem identification and `match_problem` for difficulty and tag matching.
- `源码/picker/worker.py` draws on `get_all_problems` and `pick_unsolved_problems` to filter by type and rating, exclude solved problems and sample without replacement. XCPC Hub’s main process handles network requests and validates the results.

Copyright (c) 2026 s7win99. The maintainer received permission from the author on December 29, 2026 in [issue #1](https://github.com/s7win99/cf-random-picker/issues/1). See the [upstream MIT license commit](https://github.com/s7win99/cf-random-picker/commit/86662758de267418491fb08ad4d74e002b62d30c) and the full license in [Appendix B](#license-b).

<a name="en-references"></a>

## Reference projects

[简体中文](#zh-references) · [Back to top](#en)

These projects informed feature design and the interpretation of public endpoints and fields. XCPC Hub copied no source code from them. License information reflects the records available when the projects were consulted.

| Project | License on record | Scope of reference |
| --- | --- | --- |
| [zhongyuwei/cp-competitions](https://github.com/zhongyuwei/cp-competitions) | No LICENSE file | Feature ideas only |
| [ZF3373/icpc-workbench](https://github.com/ZF3373/icpc-workbench) | GPL-3.0-only | Endpoint paths and field names. XCPC Hub implements the adapter independently. |
| [Dddddduo/acm-grade2](https://github.com/Dddddduo/acm-grade2) and [upstream Bhu-Acm/acm-grade2](https://github.com/Bhu-Acm/acm-grade2) | Neither had a LICENSE file | API parameters and field names |
| [Gerchart-GXT/acm-training-monitor](https://github.com/Gerchart-GXT/acm-training-monitor) | No LICENSE file | Nowcoder calendar endpoint and organization of data retrieval |

<a name="en-services"></a>

## Data services and public interfaces

[简体中文](#zh-services) · [Back to top](#en)

| Source | Interface or license | Use |
| --- | --- | --- |
| [Codeforces](https://codeforces.com/apiHelp) | Official public API | Public problems, contests, submissions and ratings. Requests follow the API rules and rate limits. |
| [AtCoder](https://atcoder.jp) | Official public pages | Public profiles, contest listings and contest pages |
| [Kenkoooo AtCoder Problems](https://github.com/kenkoooo/AtCoderProblems) | MIT License, Copyright (c) 2019 kenkoooo | Only the public endpoints `atcoder-api/v3/user/submissions`, `resources/contests.json` and `contest-problem.json` are used. No source code was copied. Requests are spaced more than one second apart in line with the API documentation. See [Appendix A](#license-a). |
| [Nowcoder](https://ac.nowcoder.com) | Public pages and endpoints | Public ratings, contests and submissions via `rating-basic`, `contest-joined-history`, `status-list`, `vip-index` and `calendar`, among others. The independently implemented adapter collects no passwords, submitted source code or login tokens. No code was copied from third-party open-source projects. |

XCPC Hub is independent of Codeforces, AtCoder and Nowcoder. None of these platforms sponsors or endorses the project.

### GitHub update services

The app queries the [GitHub Releases API](https://api.github.com/repos/athreeman/XCPC-HUB/releases) for public versions and release notes. When API access is limited, stable checks try the [latest stable release page](https://github.com/athreeman/XCPC-HUB/releases/latest) and preview checks try the [public release list](https://github.com/athreeman/XCPC-HUB/releases). After you confirm a download, the app retrieves the checksum manifest and installer from GitHub and its asset delivery services.

Update requests include the app version and exclude contest accounts, training records and templates. The app generates stable update reminders locally.

<a name="en-components"></a>

## Dependencies and components

[简体中文](#zh-components) · [Back to top](#en)

### Runtime and bundled components

The versions below apply to XCPC Hub v1.3.2. See `源码/package-lock.json` and `源码/requirements.txt` for dependency details.

| Component | Version | License | Purpose |
| --- | --- | --- | --- |
| Electron | 41.0.0 | MIT License | Includes Chromium, Node.js and SQLite. See `LICENSE` and `LICENSES.chromium.html` in the installation directory. |
| SQLite | Bundled with Electron | Public domain | Local storage |
| Python | 3.12.10 | PSF License | Embedded runtime. See `resources/python/LICENSE.txt`. |
| requests | 2.32.5 | Apache-2.0 | Python dependency |
| urllib3 | 2.6.3 | MIT | Python dependency |
| certifi | 2025.11.12 | MPL-2.0 | Python dependency |
| charset-normalizer | 3.4.4 | MIT | Python dependency |
| idna | 3.11 | BSD-3-Clause | Python dependency |
| React | 19.2.4 | MIT | UI framework |
| React DOM | 19.2.4 | MIT | UI rendering |
| scheduler | 0.27.0 | MIT | React task scheduling |
| lucide-react | 0.563.0 | ISC, with some icons from Feather (MIT) | Interface icons |
| highlight.js | 11.11.1 | BSD-3-Clause | Syntax highlighting |
| adm-zip | 0.5.16 | MIT | ZIP archive handling |
| Marked | 15.0.12 | MIT | Markdown parsing for release notes |
| DOMPurify | 3.5.2 | MPL-2.0 or Apache-2.0 | HTML sanitization for release notes |

Python dependency licenses are in the respective `dist-info` directories. The installed application includes the project license, third-party notices and bundled JavaScript license texts in `resources/NOTICES.txt`.

### Build tools

| Component | Version | License | Purpose |
| --- | --- | --- | --- |
| esbuild | 0.27.3 | MIT | Bundles the UI and main process |
| TypeScript | 5.9.3 | Apache-2.0 | Type checking and transpilation |
| Prettier | 3.6.2 | MIT | Code formatting |
| rcedit | 5.0.2 | MIT | Sets the application icon during packaging |

The build scripts use 7zip-bin to extract build resources and NSIS to create the Windows installer and standalone uninstaller.

Pillow is used only for optional icon regeneration. Running, building and installing the app normally do not require Pillow, and the installer does not bundle it. The application icons use the supplied `XCPC-Hub-Logo.png` artwork. The project maintains the interface labels in `src/tagLabels.json`.

---

<a name="license-a"></a>

## 附录 A · Appendix A — Kenkoooo AtCoder Problems (MIT)

```text
MIT License

Copyright (c) 2019 kenkoooo

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

<a name="license-b"></a>

## 附录 B · Appendix B — s7win99/cf-random-picker (MIT)

```text
MIT License

Copyright (c) 2026 s7win99

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

[简体中文](#zh) · [English](#en)
