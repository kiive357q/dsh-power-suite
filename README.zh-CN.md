# dsh-power-suite · DeepSeek Harness 8 合 1 离线开发者效率插件套件

[English](README.md) · [简体中文](README.zh-CN.md)

面向 **DeepSeek Harness (`0.2.2-rc.5+`)** 的 8 合 1 零依赖、离线优先开发者插件合集仓库。`packages/` 下每款插件均可独立安装，自带右侧栏工作台、28px 输入栏弹窗、零 Token 原生斜杠命令与自动化测试，并在 [GitHub Releases](https://github.com/kiive357q/dsh-power-suite/releases) 提供独立预构建 `.tgz` 安装包。

## 内置插件一览（8 款）

| 插件包 | 版本 | 核心能力 | 斜杠命令 |
| --- | --- | --- | --- |
| [`dsh-sqlite-studio`](packages/dsh-sqlite-studio) | `0.1.0` | 基于 Node 22 原生 `node:sqlite` 的零依赖只读 SQLite 浏览器、表结构芯片、安全 SQL 执行与 Markdown 表格复制 | `/sqlite-schema`, `/sql` |
| [`dsh-regex-cron-lab`](packages/dsh-regex-cron-lab) | `0.1.0` | 离线正则调试器、确定性 UTC 5 字段 Cron 未来触发推演、离线 JWT 解码、时间戳与 Base64 编解码 | `/cron`, `/regex`, `/jwt` |
| [`dsh-mermaid-studio`](packages/dsh-mermaid-studio) | `0.1.0` | 离线 Mermaid 语法检查器、零 CDN 纯 SVG 流程图与时序图渲染器、6 套常用架构模板 | `/mermaid-check` |
| [`dsh-session-exporter`](packages/dsh-session-exporter) | `0.1.0` | 将当前 DSH 会话一键导出为 Markdown（含 YAML Frontmatter）、暗/亮双主题独立 HTML 或 JSON，自动脱敏密钥 | `/export-dir` |
| [`dsh-changelog-gen`](packages/dsh-changelog-gen) | `0.1.0` | Conventional Commits 解析器、自动 Semver 版本号推算与分组 Release Notes / Changelog 生成器 | `/changelog`, `/next-version` |
| [`dsh-json-schema-lab`](packages/dsh-json-schema-lab) | `0.1.0` | 离线 JSON 格式化/键排序、安全 JSONPath 查询引擎、TypeScript Interface 与 JSON Schema 自动推导、JSON 转 YAML | `/json-fmt`, `/json-ts`, `/json-path` |
| [`dsh-webhook-inspector`](packages/dsh-webhook-inspector) | `0.1.0` | 内置本地 Webhook 收件箱（`/webhook-inbox/<channel>`）、敏感请求头脱敏、HMAC-SHA256 验签与一键 cURL 重放 | `/webhook-url`, `/webhook-recent` |
| [`dsh-snippet-runner`](packages/dsh-snippet-runner) | `0.1.0` | 基于 Node VM 严格超时与无 `fs`/`process` 隔离的 JS 快速求值沙箱、控制台捕获与持久化代码片段库 | `/eval-js`, `/snippets` |

## 安装方式

从 [Releases](https://github.com/kiive357q/dsh-power-suite/releases) 按需下载任意插件 `.tgz` 包，在 DSH 插件管理器导入或命令行安装：

```bash
dsh plugin --profile desktop add ./dsh-sqlite-studio-0.1.0.tgz
dsh plugin --profile desktop add ./dsh-json-schema-lab-0.1.0.tgz
```

## 开源协议

MIT © 2026 kiive357q
