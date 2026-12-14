# DeepSeek Harness (DSH `0.2.2-rc.5+`) 87 款开源插件全景矩阵与架构合并优化报告

本报告系统梳理了 `kiive357q` GitHub 账号下面向 **DeepSeek Harness (`>=0.2.2-rc.5 <0.3.0`)** 构建的 **87 款插件完整开源矩阵**（由 **11 款独立旗舰/桥接插件仓库** 与 **`dsh-power-suite v2.0.0` 76 合 1 聚合套件** 组成），并记录了架构合并、包体积压缩与零冲突静态审计的量化结果。

---

## 一、全景生态拓扑架构

1. **独立旗舰与系统桥接层（11 款独立仓库，面向重交互或跨进程 MCP/网关集成）**
   - 旗舰视觉小说引擎与 AI 编剧工作台：`dsh-nekojishi-vn` (`v0.5.0`)
   - Windows 零延迟文件检索 MCP + DSH 插件双栈：`everything-zero-mcp` (`v0.2.0`)
   - Windows 多路由本地 AI 网关 + DSH 监控插件：`win-ai-gateway` (`v0.2.0`)
   - 8 款高频独立桌面工作流插件（全部升级至 `v0.2.0`）：`dsh-prompt-firewall`、`dsh-diff-review`、`dsh-context-budget`、`dsh-prompt-vault`、`dsh-env-doctor`、`dsh-http-playground`、`dsh-kanban-board`、`dsh-focus-pomodoro`。
2. **高密度零依赖离线工具层（`dsh-power-suite v2.0.0` 单仓 76 款插件，归并为 6 大领域专版）**
   - 统一采用 **零外部运行时依赖（Zero Runtime Dependencies）**、Node 22 原生内置模块（`node:sqlite`、`node:crypto` / WebCrypto、`node:vm`、`node:tls`、`Intl`）与纯离线算法实现。
   - 每款插件同时提供：**右侧边栏标签页** + **28px 输入栏快捷模态窗** + **零 Token 原生斜杠命令** + **本地回环 HTTP API**。

---

## 二、架构合并与工程优化量化成效

| 优化维度 | 优化前 (`v1.1.0` / 分散脚本基线) | 优化后 (`v2.0.0` 合并内核) | 提升幅度 |
| --- | --- | --- | --- |
| 构建脚本代码行数（76 子包合计） | `3,344` 行（每包 44 行重复 `esbuild` 模板） | `988` 行 + 单一 `scripts/shared-build.mjs` | **减少 70.5% 重复样板代码** |
| 全量 76 款插件构建耗时 | ~`48.0s`（串行启动 76 次 Node 子进程） | **`0.97s`**（单进程共享 `esbuild` 12 路并发） | **提速 ~49×** |
| 全量 76 套自动化单测耗时 | ~`21.5s`（串行 `execFileSync`） | **`2.89s`**（8 路异步 Worker 并发池） | **提速 ~7.4×** |
| `lib/` 产物未压缩总占用 | `4,061,912 B` (`3.87 MB`，含冗余 `.map` 与未压缩 CSS/JS) | **`1,286,283 B` (`1.23 MB`，保留可读符号的语法/空白压缩)** | **缩减 68.3% 磁盘体积** |
| 全部 76 个 `.tgz` 发布包总大小 | ~`1,480 KB` | **`500.7 KB`（平均每款插件仅 `6.59 KB`！）** | **缩减 66.2% 分发体积** |
| 跨插件命名空间与 UI 插槽冲突数 | 2 处早期历史 UI `order` 重叠 | **6 大命名空间（ID/路由/命令/3 类插槽）`0` 冲突** | **100% 零冲突通过** |

---

## 三、第一部分：11 款独立旗舰与专项工作流插件矩阵

| 序号 | 仓库名称 | 最新版本 | 定位与核心特性 | 代表斜杠命令 / 能力 |
| :---: | --- | :---: | --- | --- |
| S1 | [`dsh-nekojishi-vn`](https://github.com/kiive357q/dsh-nekojishi-vn) | `v0.5.0` | DSH 视觉小说引擎、分支剧情图谱、AI 续写与状态机存档系统 | 独立右侧剧场 + 剧情编辑器 |
| S2 | [`everything-zero-mcp`](https://github.com/kiive357q/everything-zero-mcp) | `v0.2.0` | Windows Everything SDK IPC 毫秒级文件搜索 MCP 服务 + DSH 面板插件 | MCP 工具链 + DSH `.tgz` |
| S3 | [`win-ai-gateway`](https://github.com/kiive357q/win-ai-gateway) | `v0.2.0` | 本地多模型 OpenAI 兼容智能路由网关 + DSH 实时状态插件 | 路由健康探测 + DSH `.tgz` |
| S4 | [`dsh-prompt-firewall`](https://github.com/kiive357q/dsh-prompt-firewall) | `v0.2.0` | 发送前 API 密钥、身份证号、手机号、内网 IP 实时拦截与一键脱敏 | `/fw-scan`, `/fw-sanitize` |
| S5 | [`dsh-diff-review`](https://github.com/kiive357q/dsh-diff-review) | `v0.2.0` | 本地 Git 工作区变更审阅、分支对比与提交详情速览面板 | `/git-status`, `/git-branches`, `/git-show` |
| S6 | [`dsh-context-budget`](https://github.com/kiive357q/dsh-context-budget) | `v0.2.0` | 对话与工程目录 Token 预算透视及上下文瘦身估算器 | `/tokens`, `/dir-tokens` |
| S7 | [`dsh-prompt-vault`](https://github.com/kiive357q/dsh-prompt-vault) | `v0.2.0` | 带 `{{变量}}` 模板渲染、分类检索与置顶的本地提示词保险箱 | `/vault-list`, `/vault-pin` |
| S8 | [`dsh-env-doctor`](https://github.com/kiive357q/dsh-env-doctor) | `v0.2.0` | 本机开发工具链版本体检（Node/Python/Git/Rust/Docker）与端口占用排查 | `/env-check`, `/check-port` |
| S9 | [`dsh-http-playground`](https://github.com/kiive357q/dsh-http-playground) | `v0.2.0` | 内嵌轻量 REST / SSE 接口调试台与常用端点预设夹 | `/http-get`, `/http-presets` |
| S10 | [`dsh-kanban-board`](https://github.com/kiive357q/dsh-kanban-board) | `v0.2.0` | 本地持久化三栏敏捷看板（待办 / 进行中 / 已完成） | `/card-add`, `/card-done`, `/card-del` |
| S11 | [`dsh-focus-pomodoro`](https://github.com/kiive357q/dsh-focus-pomodoro) | `v0.2.0` | 深度编码番茄钟、每日专注目标追踪与会话统计组件 | `/focus-start`, `/focus-goal` |

---

## 四、第二部分：`dsh-power-suite v2.0.0` 6 大领域专版（76 款插件）

### 1. `ai-llm` — AI 大模型、提示词、RAG 切片与 MCP 专版（7 款）
| # | 插件包名 | 打包体积 (JS) | 斜杠命令 | HTTP 路由 | 核心能力 |
| :---: | --- | :---: | --- | --- | --- |
| 1 | `dsh-prompt-eval-rubric` | 16.5 KB | `/eval-output` | `/eval-rubric-api` | 零 API 确定性大模型输出加权断言评测与评分卡 |
| 2 | `dsh-prompt-token-compactor` | 12.7 KB | `/compact-json` | `/token-compact-api` | 重复 JSON 对象数组转 TOON/TSV 紧凑提示词表示与空值剥离 |
| 3 | `dsh-rag-chunking-lab` | 14.0 KB | `/rag-chunks` | `/rag-chunk-api` | RAG 固定窗口/句边界/Markdown 标题切片与重叠率仿真 |
| 4 | `dsh-mcp-config-validator` | 14.3 KB | `/mcp-lint` | `/mcp-lint-api` | `mcpServers` JSON 校验、明文密钥告警与 Windows `cmd /c npx` 兼容检查 |
| 5 | `dsh-json-lines-studio` | 13.6 KB | `/jsonl-check`, `/jsonl-sample` | `/jsonl-api` | JSONL/NDJSON 逐行校验与 LLM SFT 微调对话集角色/Token 审计 |
| 6 | `dsh-unit-num-converter` | 18.1 KB | `/radix`, `/vram` | `/unit-calc-api` | BigInt 任意进制转换、字节换算与本地大模型量化/KV Cache 显存估算 |
| 7 | `dsh-session-exporter` | 20.2 KB | `/export-dir` | `/session-exporter-api` | DSH 会话导出为带 Frontmatter 的 Markdown、独立 HTML 或脱敏 JSON |

### 2. `security-auth` — 信息安全、密码学、零信任与合规专版（12 款）
| # | 插件包名 | 打包体积 (JS) | 斜杠命令 | HTTP 路由 | 核心能力 |
| :---: | --- | :---: | --- | --- | --- |
| 8 | `dsh-crypto-codec-lab` | 15.6 KB | `/hash`, `/gen-secret`, `/b64` | `/crypto-lab-api` | 离线 SHA-256/512/HMAC、Base64/Hex/URL 编解码与 CSPRNG 高熵口令 |
| 9 | `dsh-dotenv-crypto-seal` | 12.5 KB | `/seal-file`, `/unseal-file` | `/crypto-seal-api` | WebCrypto PBKDF2-SHA256 (21 万次迭代) + AES-256-GCM 认证加密信封 |
| 10 | `dsh-env-template-gen` | 12.7 KB | `/gen-env-example`, `/env-keys` | `/env-template-api` | `.env` 零泄漏审计与类型化 `.env.example` 安全占位模板生成 |
| 11 | `dsh-ssl-pem-inspector` | 13.9 KB | `/cert-info` | `/ssl-pem-api` | X.509 SSL/TLS 证书到期倒计时、SAN、指纹解析与私钥泄漏拦截 |
| 12 | `dsh-csp-sri-builder` | 15.7 KB | `/sri`, `/csp-audit` | `/csp-sri-api` | Content-Security-Policy 安全指令审计与 W3C SRI 完整性哈希生成 |
| 13 | `dsh-oauth-pkce-oidclab` | 12.9 KB | `/pkce`, `/oauth-url` | `/oauth-lab-api` | OAuth 2.1 RFC 7636 PKCE S256 挑战码生成、授权链接与 OIDC 声明审计 |
| 14 | `dsh-dns-spf-dmarc-lab` | 14.9 KB | `/spf-check`, `/dmarc-gen` | `/dns-auth-api` | RFC 7208 SPF 10 次查询上限与 `+all` 审计、DMARC 及 CAA 记录生成 |
| 15 | `dsh-ssh-config-studio` | 15.4 KB | `/ssh-audit`, `/ssh-tunnel` | `/ssh-studio-api` | OpenSSH 配置中间人/Agent 转发风险审计与保活隧道命令构建 |
| 16 | `dsh-chmod-cidr-lab` | 15.8 KB | `/cidr`, `/chmod` | `/netperm-api` | IPv4 CIDR 子网掩码/主机段计算与 Unix `chmod` 权限矩阵 |
| 17 | `dsh-dep-license-audit` | 12.0 KB | `/license-audit` | `/license-audit-api` | Node/Python 依赖树 SPDX 开源传染性协议审计与 Markdown SBOM |
| 18 | `dsh-license-header-gen` | 21.6 KB | `/spdx` | `/spdx-gen-api` | 7 类主流 SPDX 开源协议全文与多语言源码文件协议头生成 |
| 19 | `dsh-unicode-i18n-lab` | 22.6 KB | `/unicode-inspect`, `/i18n-diff` | `/unicode-i18n-api` | BiDi 双向控制符源码木马/零宽字符/同形字检测与多语言键值核对 |

### 3. `devops-cloud` — 云原生运维、容器编排、CI/CD 与 SRE 专版（15 款）
| # | 插件包名 | 打包体积 (JS) | 斜杠命令 | HTTP 路由 | 核心能力 |
| :---: | --- | :---: | --- | --- | --- |
| 20 | `dsh-dockerfile-auditor` | 16.0 KB | `/docker-audit` | `/docker-audit-api` | Dockerfile 镜像体积与非 root 安全加固静态评分（0–100） |
| 21 | `dsh-docker-compose-auditor` | 18.3 KB | `/compose-audit` | `/compose-audit-api` | Compose 服务拓扑、宿主机端口冲突、循环依赖与特权容器审计 |
| 22 | `dsh-yaml-k8s-linter` | 18.8 KB | `/k8s-audit` | `/k8s-lint-api` | YAML 缩进/重复键校验与 Kubernetes 清单安全配额加固评分 |
| 23 | `dsh-github-actions-linter` | 14.5 KB | `/gha-audit` | `/gha-lint-api` | GitHub Actions 脚本注入、`pull_request_target` 与未锁 SHA 供应链审计 |
| 24 | `dsh-cron-systemd-gen` | 15.6 KB | `/systemd-gen` | `/systemd-gen-api` | 加固版 Linux `systemd` 服务/定时器与 Windows 计划任务脚本生成 |
| 25 | `dsh-nginx-caddy-gen` | 15.3 KB | `/nginx-proxy`, `/caddy-proxy` | `/proxy-gen-api` | 支持 AI SSE 无缓冲流式输出、WebSocket 与 TLS 的 Nginx/Caddy 反代生成 |
| 26 | `dsh-api-rate-backoff-sim` | 13.1 KB | `/sla`, `/backoff` | `/sre-calc-api` | SRE 指数退避 + Jitter 抖动仿真、令牌桶突发容量与 SLA 故障预算计算 |
| 27 | `dsh-network-port-atlas` | 17.8 KB | `/port-info`, `/fw-rule` | `/port-atlas-api` | AI/数据库/中间件常用端口图谱（Ollama/vLLM/Qdrant 等）与跨平台防火墙规则 |
| 28 | `dsh-health-monitor` | 13.5 KB | `/probe`, `/services-health` | `/health-monitor-api` | 本地微服务与推理端点并发 HTTP 健康探针（内置 SSRF 防护） |
| 29 | `dsh-log-tailer` | 12.3 KB | `/tail-log` | `/log-tailer-api` | O(1) 尾部定位高速 `.log`/`.jsonl` 追踪器与密钥自动脱敏 |
| 30 | `dsh-python-dep-auditor` | 16.1 KB | `/py-deps` | `/py-deps-api` | Python `requirements.txt` / `pyproject.toml` 锁版本审查与 `uv` 迁移生成 |
| 31 | `dsh-semver-range-lab` | 21.2 KB | `/semver-check`, `/semver-sort` | `/semver-lab-api` | SemVer 2.0.0 区间求值、版本排序与升级推演 |
| 32 | `dsh-gitignore-studio` | 16.2 KB | `/gi-compose`, `/gi-test` | `/gitignore-api` | 多技术栈 `.gitignore` 组合去重与 `!`/`**` 路径匹配追踪 |
| 33 | `dsh-makefile-task-runner` | 13.1 KB | `/tasks` | `/tasks-api` | 工作区 `package.json`/`Makefile`/`justfile`/`pyproject.toml` 只读任务目录 |
| 34 | `dsh-toml-config-lab` | 17.0 KB | `/toml-json` | `/toml-lab-api` | 零依赖 TOML / INI 与 JSON 双向无损转换器 |

### 4. `data-sql-schema` — 数据工程、SQL、列式存储与 Schema 专版（14 款）
| # | 插件包名 | 打包体积 (JS) | 斜杠命令 | HTTP 路由 | 核心能力 |
| :---: | --- | :---: | --- | --- | --- |
| 35 | `dsh-sqlite-studio` | 15.7 KB | `/sqlite-schema`, `/sql` | `/sqlite-studio-api` | 基于 Node 22 `node:sqlite` 的零依赖只读 SQLite 浏览器与查询台 |
| 36 | `dsh-sql-formatter-lab` | 16.0 KB | `/sql-fmt`, `/sql-lint` | `/sql-fmt-api` | SQL 格式化/压缩与无 `WHERE` 删改、`DROP`/`TRUNCATE` 危险拦截 |
| 37 | `dsh-sql-ddl-erd` | 17.0 KB | `/ddl-erd` | `/ddl-erd-api` | SQL `CREATE TABLE` DDL 转 Mermaid `erDiagram` 与 TypeScript DTO |
| 38 | `dsh-parquet-arrow-sizer` | 22.3 KB | `/storage-est`, `/warehouse-cost` | `/storage-est-api` | Apache Arrow 内存、Parquet (Zstd/Snappy)、CSV/JSONL 与 `$5/TB` 列裁剪成本估算 |
| 39 | `dsh-redis-resp-studio` | 13.5 KB | `/redis-resp`, `/redis-mem` | `/redis-lab-api` | Redis RESP2/RESP3 协议编解码、高危命令拦截与 Keyspace 内存估算 |
| 40 | `dsh-csv-table-lab` | 16.5 KB | `/csv-md`, `/csv-stats` | `/csv-lab-api` | RFC 4180 CSV/TSV 解析、列数值统计与 Markdown/JSON 导出 |
| 41 | `dsh-json-schema-lab` | 24.3 KB | `/json-fmt`, `/json-ts`, `/json-path` | `/json-lab-api` | JSON 格式化、安全 JSONPath、TS 接口/JSON Schema 推导与 YAML 转换 |
| 42 | `dsh-json-diff-patch` | 12.7 KB | `/json-diff` | `/json-diff-api` | 忽略键序的语义化 JSON 深度对比与 RFC 6902 JSON Patch 生成 |
| 43 | `dsh-protobuf-schema-lab` | 17.4 KB | `/proto-inspect` | `/proto-lab-api` | Protobuf `.proto` 字段号冲突/保留段审查、gRPC 浏览与 TS 代码生成 |
| 44 | `dsh-graphql-schema-lab` | 21.6 KB | `/gql-types` | `/gql-lab-api` | GraphQL SDL 类型审查与防环路 Query/Mutation 骨架生成 |
| 45 | `dsh-mock-data-gen` | 18.4 KB | `/mock-json`, `/mock-csv`, `/mock-sql` | `/mock-data-api` | 基于 Mulberry32 确定性种子的测试数据集生成（JSON/CSV/SQL） |
| 46 | `dsh-xml-html-tree` | 17.6 KB | `/xml-fmt`, `/xml-stats` | `/xml-tree-api` | XML/HTML 良构性检查、嵌套深度分析与 JSON 树转换 |
| 47 | `dsh-markdown-table-lab` | 15.5 KB | `/md-table-fmt`, `/md-table-latex` | `/md-table-api` | CJK 宽字符对齐的 GFM 表格美化、列排序与学术 LaTeX `booktabs` 导出 |
| 48 | `dsh-regex-cron-lab` | 26.0 KB | `/cron`, `/regex`, `/jwt` | `/dev-lab-api` | 离线正则捕获组调试、UTC Cron 触发推演与 JWT/时间戳工具箱 |

### 5. `web-api-net` — Web 前端、HTTP/HAR 协议、无障碍与 CLDR 国际化专版（12 款）
| # | 插件包名 | 打包体积 (JS) | 斜杠命令 | HTTP 路由 | 核心能力 |
| :---: | --- | :---: | --- | --- | --- |
| 49 | `dsh-openapi-explorer` | 16.1 KB | `/openapi-list` | `/openapi-api` | OpenAPI 3.x / Swagger 2.0 接口检索与一键 `cURL`/`fetch()` 生成 |
| 50 | `dsh-webhook-inspector` | 17.3 KB | `/webhook-url`, `/webhook-recent` | `/webhook-inbox`, `/webhook-inspector-api` | 本地 HTTP Webhook 调试收件箱、HMAC-SHA256 验签与重放生成 |
| 51 | `dsh-http-status-headers` | 24.8 KB | `/http-code`, `/cors-gen` | `/http-ref-api` | RFC HTTP 状态码速查、响应安全头评分与 CORS 构建器 |
| 52 | `dsh-url-query-studio` | 13.8 KB | `/url-parse`, `/url-clean` | `/url-studio-api` | RFC 3986 URL 拆解、UTM 追踪参数剥离与 IDN 同形字警告 |
| 53 | `dsh-curl-code-converter` | 17.5 KB | `/curl-fetch`, `/curl-py` | `/curl-conv-api` | cURL 命令解析并转换为 JS `fetch()` / Python `httpx` / Go / PowerShell |
| 54 | `dsh-har-waterfall-analyzer` | 14.3 KB | `/har-summary` | `/har-lab-api` | `.har` 网络请求耗时瓶颈分析与 Cookie/Bearer Token 安全脱敏导出 |
| 55 | `dsh-color-design-studio` | 16.5 KB | `/contrast`, `/palette` | `/color-studio-api` | HEX/RGB/HSL 转换、WCAG 2.1 AA/AAA 对比度校验与 11 阶色板生成 |
| 56 | `dsh-svg-icon-inspector` | 15.1 KB | `/svg-clean`, `/svg-jsx` | `/svg-lab-api` | SVG XSS 脚本清洗、体积压缩、Data-URI 与 React JSX 组件生成 |
| 57 | `dsh-css-layout-clamp` | 15.6 KB | `/css-clamp`, `/px-rem` | `/css-lab-api` | Flexbox/Grid CSS + Tailwind 生成器与响应式 `clamp()` 流体字号计算 |
| 58 | `dsh-base-datauri-codec` | 15.1 KB | `/hexdump`, `/html-esc` | `/codec-lab-api` | `xxd` 十六进制字节转储、HTML 实体编解码与 Data-URI 解析台 |
| 59 | `dsh-i18n-plural-cldr` | 15.7 KB | `/intl-fmt`, `/cldr-plural` | `/cldr-intl-api` | 8 语种 CLDR 货币/紧凑数字对比、6 形态复数规则与 ICU 完整性审计 |
| 60 | `dsh-markdown-preview` | 20.2 KB | `/md-toc`, `/md-stats` | `/md-preview-api` | 零 CDN 防 XSS Markdown 渲染、TOC 大纲提取与独立 HTML 导出 |

### 6. `code-science-productivity` — 代码架构、Git 工程、科研计算与 DSH 脚手架专版（16 款）
| # | 插件包名 | 打包体积 (JS) | 斜杠命令 | HTTP 路由 | 核心能力 |
| :---: | --- | :---: | --- | --- | --- |
| 61 | `dsh-tsconfig-eslint-auditor` | 15.6 KB | `/ts-audit` | `/ts-audit-api` | 兼容 JSONC 注释的 `tsconfig.json` 严格度与现代 ESM 配置审计 |
| 62 | `dsh-ast-complexity-scanner` | 14.0 KB | `/code-health` | `/code-health-api` | 多语言（JS/TS/Py/Go/Rust）圈复杂度、嵌套深度与技术债密度扫描 |
| 63 | `dsh-snippet-runner` | 15.5 KB | `/eval-js`, `/snippets` | `/snippet-runner-api` | 隔离超时的 Node VM JavaScript 求值沙箱与持久化代码片段夹 |
| 64 | `dsh-case-string-lab` | 13.8 KB | `/case`, `/dedupe-lines` | `/case-lab-api` | 8 种标识符命名风格智能互转与多行文本去重排序工作台 |
| 65 | `dsh-text-diff-lab` | 14.4 KB | `/text-diff` | `/text-diff-api` | 无需 Git 的 LCS 双文本对比、相似度计算与 Unified Patch 导出 |
| 66 | `dsh-git-stats-heatmap` | 11.1 KB | `/git-stats` | `/git-stats-api` | 本地 Git 12 周 SVG 贡献热力图、活跃星期分布与贡献者排行 |
| 67 | `dsh-git-workflow-coach` | 14.7 KB | `/branch-name`, `/commit-lint` | `/git-coach-api` | 规范化分支名生成、Conventional Commits 校验与 PR 检查清单生成 |
| 68 | `dsh-changelog-gen` | 16.3 KB | `/changelog`, `/next-version` | `/changelog-api` | Conventional Commits 自动推算 Semver 下一版本并生成 Release Notes |
| 69 | `dsh-mermaid-studio` | 24.1 KB | `/mermaid-check` | `/mermaid-studio-api` | 离线 Mermaid 语法校验器与零 CDN 纯 SVG 流程图/时序图渲染器 |
| 70 | `dsh-ascii-diagram-box` | 18.4 KB | `/ascii-box`, `/ascii-flow` | `/ascii-box-api` | 适配中日韩全角宽度的 Unicode 盒框、流水线图与目录树生成器 |
| 71 | `dsh-time-zone-planner` | 16.5 KB | `/tz`, `/tz-overlap` | `/tz-planner-api` | IANA 全球多时区时钟、时间戳转换与跨时区会议黄金重叠窗口计算 |
| 72 | `dsh-bibtex-cite-lab` | 16.9 KB | `/bib-check`, `/bib-cite` | `/bib-lab-api` | BibTeX 文献校验及 APA / IEEE / 中国国标 GB/T 7714 引文格式化 |
| 73 | `dsh-math-matrix-stats` | 22.6 KB | `/calc`, `/stats` | `/math-stats-api` | 零 `eval` 递归下降科学计算器、IQR/P95/P99 描述统计与矩阵行列式分析 |
| 74 | `dsh-latex-formula-lab` | 13.8 KB | `/latex-lint` | `/latex-lab-api` | LaTeX 数学公式定界符、`\begin/\end` 环境与 `\left/\right` 平衡静态检查 |
| 75 | `dsh-chem-molweight-calc` | 17.7 KB | `/mol-mass`, `/molarity` | `/chem-calc-api` | IUPAC 化学分子量（支持括号配合物与结晶水合物）、元素质量百分比与溶液摩尔浓度/稀释计算 |
| 76 | `dsh-plugin-scaffold-gen` | 20.1 KB | `/dsh-init`, `/dsh-manifest-lint` | `/dsh-scaffold-api` | DeepSeek Harness `0.2.2-rc.5+` 插件脚手架生成器与 `package.json` 规范审计台 |
