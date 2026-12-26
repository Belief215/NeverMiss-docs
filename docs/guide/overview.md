# 概览与三端架构

NeverMiss（智群闪醒）是一套**部署在你自己服务器或电脑上的开源 AI 群聊工作台**。它的目标很直接：帮你盯住那些消息多、容易漏看重点的群聊，让 AI 自动把真正需要你跟进的**任务、截止日期、文件线索**捞出来，并在手机上给你一份清爽的每日简报。

::: info 版本定位说明（v0.1.0）
NeverMiss `v0.1.0` 面向**个人或小团队在私有网络 / 受控环境自托管使用**，而不是对外开放自助注册的公网 SaaS 平台。部署到非本机环境前，建议先阅读 [安全边界与生产清单](/security/boundaries)。
:::

## 一条消息是如何变成待办的？

不管是飞书群聊里的讨论，还是你用脚本通过 Webhook 推过来的通知，都会走完下面这 5 步：

```text
  飞书群聊（WebSocket 长连接）         任意系统 / 脚本（HTTP Webhook）
              │                                    │
              └──────────────┬─────────────────────┘
                             ▼
            ① 统一入口校验与规范化（Java 后端 :8080）
                             │
                             ▼
            ② Redis Stream 队列缓冲（nevermiss:inbound:stream）
                             │
                             ▼
            ③ 过滤无意义水话并落库（MySQL raw_message）
                             │
                             ▼
            ④ 定时打包送往 Python AI 引擎提炼（FastAPI :8000）
                             │
                             ▼
            ⑤ 结构化任务与每日简报写入数据库 → Flutter 手机端实时查看
```

这样设计的好处有三个：

1. **接入源与核心逻辑解耦**：飞书和 Webhook 只是不同的“收信口”，进入队列后的处理、AI 提炼、手机展示完全共用同一套流程。
2. **高峰期不丢消息**：群里突然刷屏时，消息先稳稳落在 Redis Stream 队列里排队，后台按节奏批量给 AI 分析，不会把模型接口或数据库打垮。
3. **可控、可追溯**：所有原始消息、AI 批次记录和提炼结果都存在你自己的 MySQL 里，AI 助理对话时也只能通过受保护的只读工具查你的数据。

## 三端模块分工

NeverMiss 由三个核心代码模块和三个基础中间件组成：

| 模块 | 仓库目录 | 技术栈 | 负责做什么 |
| --- | --- | --- | --- |
| **Java 后端** | `backend/nevermiss-admin` | Java 21 / Spring Boot 3.5.7 / Flyway 11.7.2 / MyBatis-Plus | 接收飞书与 Webhook 消息、账号密码登录与 JWT 鉴权、任务调度、数据库自动迁移、向手机端提供 API |
| **Python AI 服务** | `nevermiss-flashwake-ai` | Python 3.11+ / FastAPI / OpenAI 兼容 SDK | 调用大模型（默认兼容 DeepSeek）从群消息中提炼任务、生成每日简报、提供流式 AI 助理对话 |
| **Flutter 移动端** | `mobile` | Flutter / `dio` / `provider` | 手机工作台：每日简报、AI 洞察、历史日历、群聊开关、流式 AI 助理、设置与密码登录 |
| **基础中间件** | `docker-compose.yml` 托管 | MySQL 8.0 / Redis 7 / MinIO | MySQL 存业务数据，Redis 做消息队列与登录限流，MinIO 存附件与生成文档 |

## 阅读路线建议

- **想先快速跑起来体验**：直接看 [部署指南（Docker Compose 一键启动）](/guide/deployment#方式一-docker-compose-一键部署推荐)。
- **想把 CI 告警、监控脚本或其他聊天工具接进来**：看 [通用 Webhook 接入](/guide/webhook)。
- **想接真实飞书工作群**：看 [飞书应用适配](/guide/feishu)。
- **准备放到云服务器或局域网长期使用**：上线前务必对照 [安全边界与生产清单](/security/boundaries) 逐项检查。
