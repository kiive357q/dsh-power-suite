# dsh-power-suite · DeepSeek Harness 55 合 1 离线开发、运维与科研插件套件

[English](README.md) · [简体中文](README.zh-CN.md)

面向 **DeepSeek Harness (`0.2.2-rc.5+`)** 的 55 合 1 零依赖、离线优先开发/运维/科研插件合集仓库。`packages/` 下每款插件均可独立安装，自带右侧栏工作台、28px 输入栏弹窗、零 Token 原生斜杠命令与自动化测试，并在 [GitHub Releases](https://github.com/kiive357q/dsh-power-suite/releases) 附带独立预构建 `.tgz` 安装包。

## 内置插件一览（55 款）

| 插件包 | 版本 | 核心能力 | 斜杠命令 |
| --- | --- | --- | --- |
| [`dsh-sqlite-studio`](packages/dsh-sqlite-studio) | `0.1.0` | Node 22 原生 `node:sqlite` 零依赖只读 SQLite 浏览器、表结构芯片、安全 SQL 执行与 Markdown 表格复制 | `/sqlite-schema`, `/sql` |
| [`dsh-regex-cron-lab`](packages/dsh-regex-cron-lab) | `0.1.0` | 离线正则调试器、确定性 UTC 5 字段 Cron 未来触发推演、离线 JWT 解码、时间戳与 Base64 编解码 | `/cron`, `/regex`, `/jwt` |
| [`dsh-mermaid-studio`](packages/dsh-mermaid-studio) | `0.1.0` | 离线 Mermaid 语法检查器、零 CDN 纯 SVG 流程图与时序图渲染器、6 套常用架构模板 | `/mermaid-check` |
| [`dsh-session-exporter`](packages/dsh-session-exporter) | `0.1.0` | 一键导出当前 DSH 会话为 Markdown（含 YAML Frontmatter）、暗/亮独立 HTML 或 JSON，自动脱敏密钥 | `/export-dir` |
| [`dsh-changelog-gen`](packages/dsh-changelog-gen) | `0.1.0` | Conventional Commits 解析器、自动 Semver 版本号推算与分组 Release Notes / Changelog 生成器 | `/changelog`, `/next-version` |
| [`dsh-json-schema-lab`](packages/dsh-json-schema-lab) | `0.1.0` | 离线 JSON 格式化/键排序、安全 JSONPath 查询引擎、TypeScript Interface 与 JSON Schema 自动推导、JSON 转 YAML | `/json-fmt`, `/json-ts`, `/json-path` |
| [`dsh-webhook-inspector`](packages/dsh-webhook-inspector) | `0.1.0` | 内置本地 Webhook 收件箱（`/webhook-inbox/<channel>`）、敏感请求头脱敏、HMAC-SHA256 验签与一键 cURL 重放 | `/webhook-url`, `/webhook-recent` |
| [`dsh-snippet-runner`](packages/dsh-snippet-runner) | `0.1.0` | Node VM 严格超时与无 `fs`/`process` 隔离的 JS 快速求值沙箱、控制台捕获与持久化代码片段库 | `/eval-js`, `/snippets` |
| [`dsh-crypto-codec-lab`](packages/dsh-crypto-codec-lab) | `0.1.0` | 离线 SHA-256/512/HMAC、Base64/Hex/URL 编解码、UUID v4 与 CSPRNG 高熵口令生成器 | `/hash`, `/gen-secret`, `/b64` |
| [`dsh-log-tailer`](packages/dsh-log-tailer) | `0.1.0` | O(1) 尾部定位高速日志与 JSONL 实时追踪台，支持 ERROR/WARN/INFO 筛选、自动脱敏与实时轮询 | `/tail-log` |
| [`dsh-markdown-preview`](packages/dsh-markdown-preview) | `0.1.0` | 零 CDN 防 XSS 离线 Markdown 预览器、自动 TOC 大纲提取、字数/阅读时长统计与暗/亮独立 HTML 导出 | `/md-toc`, `/md-stats` |
| [`dsh-health-monitor`](packages/dsh-health-monitor) | `0.1.0` | 本地微服务与 AI 端点并发健康探针面板，带毫秒延迟统计、SSRF 防护与可持久化端点列表 | `/probe`, `/services-health` |
| [`dsh-color-design-studio`](packages/dsh-color-design-studio) | `0.1.0` | 离线 HEX/RGB/HSL 转换、WCAG 2.1 AA/AAA 无障碍对比度检测与 11 阶 CSS 色阶生成器 | `/contrast`, `/palette` |
| [`dsh-csv-table-lab`](packages/dsh-csv-table-lab) | `0.1.0` | 离线 RFC 4180 CSV/TSV 表格浏览器、数值列统计（min/max/mean/sum）与 Markdown/JSON 导出 | `/csv-md`, `/csv-stats` |
| [`dsh-text-diff-lab`](packages/dsh-text-diff-lab) | `0.1.0` | 无需 Git 的离线 LCS 双文本与双文件 Diff 对比器、相似度评分与 Unified Patch 导出 | `/text-diff` |
| [`dsh-env-template-gen`](packages/dsh-env-template-gen) | `0.1.0` | 零秘密泄漏的 `.env` 结构审计器与安全 `.env.example` 模板生成器（检测重复键与自动脱敏） | `/gen-env-example`, `/env-keys` |
| [`dsh-bibtex-cite-lab`](packages/dsh-bibtex-cite-lab) | `0.1.0` | 离线 BibTeX 解析、重复键/缺字段检查与 APA / IEEE / GB/T 7714 参考文献格式化工具 | `/bib-check`, `/bib-cite` |
| [`dsh-svg-icon-inspector`](packages/dsh-svg-icon-inspector) | `0.1.0` | 离线 SVG XSS 清洗、体积压缩、Data-URI 与 React JSX 图标组件一键生成器 | `/svg-clean`, `/svg-jsx` |
| [`dsh-unit-num-converter`](packages/dsh-unit-num-converter) | `0.1.0` | BigInt 进制互转、SI/IEC 字节换算与本地 LLM 参数量/量化/KV Cache 显存估算器 | `/radix`, `/vram` |
| [`dsh-toml-config-lab`](packages/dsh-toml-config-lab) | `0.1.0` | 零依赖 TOML/INI 与 JSON 双向转换及配置文件解析台（适配 `pyproject.toml`/`Cargo.toml`） | `/toml-json` |
| [`dsh-sql-formatter-lab`](packages/dsh-sql-formatter-lab) | `0.1.0` | 离线 SQL 格式化/压缩与危险语句静态审查器（拦截无 `WHERE` 的删改、`DROP`/`TRUNCATE`） | `/sql-fmt`, `/sql-lint` |
| [`dsh-dockerfile-auditor`](packages/dsh-dockerfile-auditor) | `0.1.0` | 离线 Dockerfile 安全与镜像体积静态审查（12 条规则、0–100 评分、非 root 与密钥泄漏检测） | `/docker-audit` |
| [`dsh-chmod-cidr-lab`](packages/dsh-chmod-cidr-lab) | `0.1.0` | 离线 IPv4 CIDR 子网掩码/范围/归属计算器 + Unix `chmod` 八进制/符号交互权限矩阵 | `/cidr`, `/chmod` |
| [`dsh-openapi-explorer`](packages/dsh-openapi-explorer) | `0.1.0` | 离线 OpenAPI 3.x / Swagger 2.0 JSON 接口浏览器与一键 `cURL`/`fetch()` 代码生成器 | `/openapi-list` |
| [`dsh-dep-license-audit`](packages/dsh-dep-license-audit) | `0.1.0` | 离线依赖与 SPDX 协议风险审计器（解析 `package.json`/`node_modules` 及 `pyproject.toml`）+ Markdown SBOM | `/license-audit` |
| [`dsh-git-stats-heatmap`](packages/dsh-git-stats-heatmap) | `0.1.0` | 离线 Git 12 周贡献热力图 SVG、周分布节奏与核心贡献者统计面板 | `/git-stats` |
| [`dsh-json-diff-patch`](packages/dsh-json-diff-patch) | `0.1.0` | 忽略键顺序的语义化深度 JSON Diff 与 RFC 6902 JSON Patch 生成器 | `/json-diff` |
| [`dsh-unicode-i18n-lab`](packages/dsh-unicode-i18n-lab) | `0.1.0` | 离线 Unicode 码点 / BiDi 木马 / 零宽隐藏字符 / 同形字检测与 i18n JSON 多语言键值/占位符核对台 | `/unicode-inspect`, `/i18n-diff` |
| [`dsh-mock-data-gen`](packages/dsh-mock-data-gen) | `0.1.0` | 基于确定性种子（Mulberry32）的离线测试数据生成器（`users`/`orders`/`events`/`products`），支持 JSON/CSV/SQL `INSERT` 导出 | `/mock-json`, `/mock-csv`, `/mock-sql` |
| [`dsh-graphql-schema-lab`](packages/dsh-graphql-schema-lab) | `0.1.0` | 离线 GraphQL SDL 解析器、未知类型静态审查与防环路 Query/Mutation 骨架及 `$variables` 生成器 | `/gql-types` |
| [`dsh-xml-html-tree`](packages/dsh-xml-html-tree) | `0.1.0` | 离线 XML/HTML 良构性校验器、格式化/压缩器、嵌套深度统计与 XML 转 JSON 树转换台 | `/xml-fmt`, `/xml-stats` |
| [`dsh-semver-range-lab`](packages/dsh-semver-range-lab) | `0.1.0` | 离线 SemVer 2.0.0 版本比较、`^`/`~`/连字符/`||` 区间求值、版本降序排序与下一版本推演工具 | `/semver-check`, `/semver-sort` |
| [`dsh-gitignore-studio`](packages/dsh-gitignore-studio) | `0.1.0` | 离线多技术栈 `.gitignore` 组合去重器（Node/Python/Rust/Go/Docker/AI-ML）与 `!`/`**` 规则匹配追踪器 | `/gi-compose`, `/gi-test` |
| [`dsh-http-status-headers`](packages/dsh-http-status-headers) | `0.1.0` | 离线 RFC HTTP 状态码速查、响应安全头审计评分（0–100 / A+–F）与 CORS 响应头生成器 | `/http-code`, `/cors-gen` |
| [`dsh-ascii-diagram-box`](packages/dsh-ascii-diagram-box) | `0.1.0` | 适配 CJK 宽字符对齐的 Unicode/ASCII 盒框、流程图、目录树与框线表格生成器 | `/ascii-box`, `/ascii-flow` |
| [`dsh-time-zone-planner`](packages/dsh-time-zone-planner) | `0.1.0` | 离线 IANA 多时区转换器（Unix Epoch / ISO-8601）与跨时区 24 小时会议重叠时段规划台 | `/tz`, `/tz-overlap` |
| [`dsh-yaml-k8s-linter`](packages/dsh-yaml-k8s-linter) | `0.1.0` | 离线 YAML 语法/制表符/重复键审查与 Kubernetes 清单安全加固评分器（0–100 分） | `/k8s-audit` |
| [`dsh-url-query-studio`](packages/dsh-url-query-studio) | `0.1.0` | 离线 RFC 3986 URL 拆解器、UTM/追踪参数一键剥离器与 IDN 同形字/明文凭据警报 | `/url-parse`, `/url-clean` |
| [`dsh-makefile-task-runner`](packages/dsh-makefile-task-runner) | `0.1.0` | 只读工作区脚本任务目录（自动扫描 `package.json`、`Makefile`、`justfile`、`pyproject.toml`） | `/tasks` |
| [`dsh-math-matrix-stats`](packages/dsh-math-matrix-stats) | `0.1.0` | 零 `eval` 安全科学表达式计算器、描述统计（均值/标准差/IQR/P95/P99）与矩阵转置/行列式分析台 | `/calc`, `/stats` |
| [`dsh-curl-code-converter`](packages/dsh-curl-code-converter) | `0.1.0` | 离线 cURL 命令解析与多语言客户端代码生成器（JS `fetch()` / Python `httpx` / Go `net/http` / PowerShell） | `/curl-fetch`, `/curl-py` |
| [`dsh-protobuf-schema-lab`](packages/dsh-protobuf-schema-lab) | `0.1.0` | 离线 `.proto` 解析器、字段编号冲突/保留段审查、gRPC 服务浏览与 TypeScript 接口生成器 | `/proto-inspect` |
| [`dsh-ssl-pem-inspector`](packages/dsh-ssl-pem-inspector) | `0.1.0` | 离线 X.509 SSL/TLS 证书与 PEM 公钥检视台（到期倒计时、SAN、SHA-256 指纹与私钥防泄漏警告） | `/cert-info` |
| [`dsh-docker-compose-auditor`](packages/dsh-docker-compose-auditor) | `0.1.0` | 离线 `docker-compose.yml` 服务拓扑图、宿主机端口冲突检测、循环依赖与容器安全审计器 | `/compose-audit` |
| [`dsh-case-string-lab`](packages/dsh-case-string-lab) | `0.1.0` | 离线标识符命名风格互转（驼峰/帕斯卡/蛇形/短横线/常量）与多行文本排序去重器 | `/case`, `/dedupe-lines` |
| [`dsh-base-datauri-codec`](packages/dsh-base-datauri-codec) | `0.1.0` | 离线 `xxd` 风格 UTF-8 十六进制转储、HTML 实体编解码与 Data-URI 构建/解析台 | `/hexdump`, `/html-esc` |
| [`dsh-cron-systemd-gen`](packages/dsh-cron-systemd-gen) | `0.1.0` | 离线加固版 Linux `systemd` 服务/定时器单元与 Windows `Register-ScheduledTask` 脚本生成器 | `/systemd-gen` |
| [`dsh-nginx-caddy-gen`](packages/dsh-nginx-caddy-gen) | `0.1.0` | 离线生产级 Nginx 与 Caddy 反向代理配置生成器（内置 WebSocket、AI/LLM SSE 无缓冲流式输出与 TLS 加固） | `/nginx-proxy`, `/caddy-proxy` |
| [`dsh-license-header-gen`](packages/dsh-license-header-gen) | `0.1.0` | 离线 SPDX 开源协议全文（MIT/Apache-2.0/BSD/ISC/MPL/GPL/Unlicense）与多语言源码协议头生成器 | `/spdx` |
| [`dsh-prompt-eval-rubric`](packages/dsh-prompt-eval-rubric) | `0.1.0` | 零 API 确定性大模型输出评估工作台（JSON/键完整性/正则/禁词/字数加权断言 + Markdown 评分表） | `/eval-output` |
| [`dsh-json-lines-studio`](packages/dsh-json-lines-studio) | `0.1.0` | 离线 JSONL/NDJSON 逐行校验器、LLM SFT 微调对话集角色与 Token 审计及 JSON Array 互转台 | `/jsonl-check`, `/jsonl-sample` |
| [`dsh-ssh-config-studio`](packages/dsh-ssh-config-studio) | `0.1.0` | 离线 OpenSSH 配置安全审计器（拦截 MITM / 通配符 ForwardAgent）与保活端口转发隧道命令生成器 | `/ssh-audit`, `/ssh-tunnel` |
| [`dsh-github-actions-linter`](packages/dsh-github-actions-linter) | `0.1.0` | 离线 GitHub Actions 供应链与安全静态审计器（拦截脚本注入、pwn-request、未锁 SHA、宽权限） | `/gha-audit` |
| [`dsh-sql-ddl-erd`](packages/dsh-sql-ddl-erd) | `0.1.0` | 离线 SQL `CREATE TABLE` DDL 解析器，一键生成 Mermaid `erDiagram` 实体关系图与 TypeScript DTO | `/ddl-erd` |
| [`dsh-markdown-table-lab`](packages/dsh-markdown-table-lab) | `0.1.0` | 适配 CJK 宽字符对齐的 GFM 表格格式化、列排序与学术 LaTeX `booktabs` / JSON 导出器 | `/md-table-fmt`, `/md-table-latex` |

## 开源协议

MIT © 2026 kiive357q
