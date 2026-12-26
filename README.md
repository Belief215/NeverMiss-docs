<div align="center">

<img src="./docs/public/logo.svg" alt="NeverMiss Docs Logo" width="76" height="76" />

<h1>NeverMiss Docs（用户手册）</h1>

<p>
  <a href="https://github.com/Belief215/NeverMiss">NeverMiss（智群闪醒）</a> 官方用户手册文档站，基于 <a href="https://vitepress.dev/">VitePress</a> 构建并自动发布至 GitHub Pages。
</p>

<p>
  <a href="https://belief215.github.io/NeverMiss-docs/">在线阅读手册</a> ·
  <a href="https://github.com/Belief215/NeverMiss">主仓库（NeverMiss）</a> ·
  <a href="https://github.com/Belief215/NeverMiss/blob/main/SECURITY.md">安全策略</a>
</p>

</div>

---

## 内容目录

- **概览与架构**：三端职责、消息入站与 AI 提炼完整数据流
- **部署指南**：Docker Compose 一键部署、源码三端启动、Flyway 迁移与存量升级、Android 外部签名
- **通用 Webhook 接入**：管理 API、HMAC-SHA256 防重放签名（Bash / Python / Node.js 示例）、宽限期双密钥轮换
- **飞书应用适配**：企业自建应用、WebSocket 长连接事件订阅、所需权限清单与群聊监控开启
- **配置说明**：Docker Compose / Java 后端 / Python AI / Flutter 全量环境变量与默认值速查
- **安全边界**：v0.1.0 自托管定位、Fail-closed 默认基线、生产上线核对清单与漏洞披露
- **常见问题（FAQ）**：容器、登录限流、Webhook 验签、网络代理、Flyway 与真机联调高频排障

## 本地开发与构建

需要 Node.js `20+`（推荐 `22 LTS`）：

```bash
npm ci
npm run docs:dev
```

生产构建与本地预览：

```bash
npm run docs:build
npm run docs:preview
```

## 自动发布（GitHub Pages）

仓库配置了 [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml)。推送到 `main` 分支后，GitHub Actions 将自动构建静态站点并部署到 GitHub Pages（`https://belief215.github.io/NeverMiss-docs/`）。

## License

Apache-2.0
