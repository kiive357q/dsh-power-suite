# dsh-sqlite-studio · DeepSeek Harness 零依赖本地 SQLite 只读浏览器与查询台

[English](README.md) · [简体中文](README.zh-CN.md)

基于 Node 22 原生 `node:sqlite` 驱动，**零外部依赖、零 C++ 编译**，在 **DeepSeek Harness (`0.2.2-rc.5+`)** 右侧栏安全浏览任意本地 `.db`/`.sqlite` 数据库结构与数据行，支持一键复制 Markdown 表格与零 Token 命令 `/sqlite-schema`、`/sql`，全程严格只读防误删。

## 安装

从 [Releases](https://github.com/kiive357q/dsh-sqlite-studio/releases) 下载 `.tgz` 后执行：

```bash
dsh plugin --profile desktop add ./dsh-sqlite-studio-0.1.0.tgz
```

## 开源协议

MIT © 2026 kiive357q
