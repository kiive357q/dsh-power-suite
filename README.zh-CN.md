# dsh-power-suite v2.0.0 · DeepSeek Harness 76 合 1 离线开发、安全、运维、数据与科研插件矩阵

[宿主验收矩阵与覆盖边界](HANDOFF.md) · DSH 0.2.2-rc.5 · CLI 需要 Node 24.9+ · `npm run host:matrix`

[English](README.md) · [简体中文](README.zh-CN.md) · [87 款全景生态矩阵报告](MATRIX_REPORT.zh-CN.md) · [机器可读目录 CATALOG.json](CATALOG.json)

面向 **DeepSeek Harness (`>=0.2.2-rc.5 <0.3.0`)** 的 **76 合 1** 零外部运行时依赖、离线优先插件合集。与同账号下 11 个独立专项插件仓库协同构成 **87 款 DSH 插件开源全景矩阵**。

## v2.0.0 合并与优化核心指标
- **规模与覆盖**：单仓集成 **76 款独立可安装插件**、**127 条零 Token 原生斜杠命令**、**77 个本地 HTTP 服务端前缀接口**。
- **共享压缩构建内核 (`scripts/shared-build.mjs`)**：消除 76 个子包重复构建样板代码 **70.5%**（构建脚本从 `3,344` 行收敛至 `988` 行），统一进程内 `esbuild` + 内联 CSS 压缩，未打包 `lib/` 体积下降 **68.3%**（`4.06 MB → 1.29 MB`），76 个 `.tgz` 成品安装包总计仅 **500.7 KB**（平均每款仅 **6.59 KB**）。
- **多核并发流水线 (`scripts/suite.mjs`)**：76 款插件全量构建仅需 **0.97 秒**，8 进程并发单测仅需 **2.89 秒**。
- **6 大命名空间 100% 零冲突审计 (`scripts/audit-matrix.mjs`)**：自动校验包名、Cordis 插件 ID、HTTP 路由前缀、斜杠命令、右侧栏引导序号（`20..97`）、全局模态窗序号（`42..119`）与输入栏按钮序号（`4..81`）全部零冲突。
- **6 大领域专版一键按需编排 (`scripts/install-domain.mjs`)**：
  1. `ai-llm`（**7 款**）：AI 大模型输出评测、TOON 提示词压缩、RAG 切片实验、MCP 配置校验、SFT JSONL 语料审计、显存估算与会话脱敏导出。
  2. `security-auth`（**12 款**）：AES-256-GCM 配置加密封装、X.509 证书检视、CSP/SRI 构建、OAuth 2.1 PKCE/OIDC、DNS SPF/DMARC/CAA、SSH 审计、SPDX 许可证与 BiDi 木马字符防护。
  3. `devops-cloud`（**15 款**）：Dockerfile、Docker Compose、K8s YAML、GitHub Actions 供应链审计、systemd/计划任务、Nginx/Caddy AI 流式反代、SRE 退避/SLA 与 Python `uv` 依赖审计。
  4. `data-sql-schema`（**14 款**）：Node 22 原生 SQLite 工作台、SQL 格式化/安全拦截、DDL 转 Mermaid ERD、Parquet/Arrow 列式存储与 `$5/TB` 扫描成本估算、Protobuf、GraphQL、Redis RESP、JSON Schema/Diff 与种子测试数据生成。
  5. `web-api-net`（**12 款**）：OpenAPI 浏览器、本地 Webhook 收件箱、HTTP 安全头/CORS、URL 追踪参数清洗、cURL 多语言转换、HAR 瀑布流脱敏分析、WCAG 无障碍配色、CSS `clamp()` 流体排版与 CLDR `Intl` 复数审计。
  6. `code-science-productivity`（**16 款**）：`tsconfig` 严格度审计、多语言圈复杂度扫描、Node VM 沙箱、Git 贡献热力图与工作流教练、Changelog/Semver、Mermaid/ASCII 架构图、科学矩阵统计、LaTeX 公式检查、BibTeX 国标引用、IUPAC 化学分子量/摩尔浓度与 DSH 插件脚手架生成器。

## 快速命令

```bash
# 查看 6 大领域专版清单或预览安装指令
npm run domain -- --list
npm run domain -- ai-llm --dry-run

# 全量极速构建、并发测试、零冲突审计与打包
npm run build:all
npm run test:all
npm run audit
npm run pack:all
```

> 完整的 76 款套件插件 + 11 款独立旗舰仓库（合计 **87 款 DSH 插件**）分类对照表、架构演进图与体积/性能优化详情，请查阅仓库内的 [MATRIX_REPORT.zh-CN.md](MATRIX_REPORT.zh-CN.md)。

## 开源协议

MIT © 2026 kiive357q
