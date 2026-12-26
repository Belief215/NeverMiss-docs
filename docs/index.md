---
layout: home

hero:
  name: NeverMiss
  text: 智群闪醒 · 用户手册
  tagline: 开源自托管的 AI 群聊工作台。把飞书与各类 Webhook 的刷屏消息，自动整理成待办任务、日程、文件线索和每日简报。
  image:
    src: /logo.svg
    alt: NeverMiss 智群闪醒图标
  actions:
    - theme: brand
      text: 5 分钟部署上手
      link: /guide/deployment
    - theme: alt
      text: 接入通用 Webhook
      link: /guide/webhook
    - theme: alt
      text: 访问 GitHub 仓库
      link: https://github.com/Belief215/NeverMiss

features:
  - icon: 🚀
    title: 一条命令跑起整套服务
    details: 用 Docker Compose 一次性拉起 MySQL、Redis、MinIO、Python AI 和 Java 后端，表结构由 Flyway 自动初始化，新手照步骤复制命令即可跑通。
    link: /guide/deployment
    linkText: 查看部署指南
  - icon: 🔗
    title: 通用 Webhook 万物可接
    details: 不绑定任何聊天软件。CI 告警、巡检脚本或任意第三方机器人，只要按规则签名发一条 HTTP POST，就能直接进入 AI 提炼流程。
    link: /guide/webhook
    linkText: 查看 Webhook 接入
  - icon: 💬
    title: 飞书长连接免公网域名
    details: 接入飞书企业自建应用时采用官方 WebSocket 长连接，家里或公司内网机器也能直接收群消息和同步群成员，无需折腾公网回调。
    link: /guide/feishu
    linkText: 查看飞书适配
  - icon: ⚙️
    title: 全量配置项一表查清
    details: 把 Compose、Java 后端、Python AI 和 Flutter 客户端的所有环境变量集中整理，标清哪些必填、哪些有安全默认值、怎么按需调整。
    link: /reference/configuration
    linkText: 查看配置说明
  - icon: 🛡️
    title: 默认收紧的安全基线
    details: 密码登录（BCrypt）、防暴力破解限流、Webhook 密钥加密落库、服务间独立令牌全部默认开启，附带上线前逐项核对清单。
    link: /security/boundaries
    linkText: 查看安全边界
  - icon: 🧰
    title: 常见问题直接对症排查
    details: 汇总 401/413/429/503 报错原因、本地网络代理冲突、Flyway 升级、Android 真机联调与正式签名打包等高频问题的现成解法。
    link: /faq/
    linkText: 查看常见问题
---

<div class="nm-showcase">
  <div class="nm-showcase-title">移动端工作台一览</div>
  <div class="nm-showcase-sub">以下 6 组共 18 屏真机界面均使用合成演示数据渲染，覆盖全部主页面、核心子抽屉、App 内服务器配置与深色模式，不包含任何真实个人或企业聊天内容。</div>
  <div class="nm-showcase-grid">
    <img src="/screenshots/workbench-overview.png" alt="NeverMiss 核心工作台界面预览：首页、AI 洞察、群聊管理" loading="lazy" />
    <img src="/screenshots/workbench-subpages.png" alt="NeverMiss 工作台子页面预览：日程时间线、文件下载详情、洞察场景还原" loading="lazy" />
    <img src="/screenshots/history-workflow.png" alt="NeverMiss 历史回溯预览：找内容、看回顾与记录详情" loading="lazy" />
    <img src="/screenshots/assistant-workflow.png" alt="NeverMiss 专属 AI 助理预览：流式对话、任务来源溯源与参考文件选择器" loading="lazy" />
    <img src="/screenshots/settings-and-server.png" alt="NeverMiss 设置中心与 App 内服务器地址配置预览" loading="lazy" />
    <img src="/screenshots/dark-mode-and-login.png" alt="NeverMiss 深色模式与自托管密码登录预览" loading="lazy" />
  </div>
</div>
