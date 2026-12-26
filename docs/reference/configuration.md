# 配置说明与环境变量

NeverMiss 所有敏感配置（密码、JWT 密钥、API Key、加密主密钥等）都遵循**“模板留空 + 环境变量注入”**原则，真实密钥文件（`.env`、`application.yml`、`key.properties`）全部被 `.gitignore` 忽略，不会进入 Git。

## 配置加载优先级

1. **Docker Compose 部署**：根目录 `.env` 注入到各容器环境变量，后端容器显式以 `classpath:/application.example.yml` 为结构模板并读取环境变量。
2. **Java 源码部署**：`backend/nevermiss-admin/src/main/resources/application.yml` 作为本地配置，同名系统环境变量优先级高于配置文件。
3. **Python AI 源码部署**：`env_loader.py` 启动时自动读取 `nevermiss-flashwake-ai/.env`，**不会覆盖**终端里已经设置好的环境变量。
   ::: warning `.env` 写法注意
   Python AI 服务的轻量加载器**不支持行尾注释**（例如 `KEY=abc # 注释` 会把 `# 注释` 当成值的一部分），写注释请独占一行。
   :::

---

## 1. Docker Compose 基础与端口（根目录 `.env`）

| 环境变量 | 默认值 | 说明 |
| --- | --- | --- |
| `BACKEND_HOST_PORT` | `8080` | 后端映射到宿主机 `127.0.0.1` 的端口 |
| `AI_HOST_PORT` | `8000` | Python AI 服务映射到宿主机 `127.0.0.1` 的端口 |
| `WITH_LIBREOFFICE` | `false` | 构建后端镜像时是否安装 LibreOffice（设为 `true` 支持 `.doc`/`.xls` 转换，镜像增大约 500 MB） |
| `MYSQL_DATABASE` | `never-miss` | MySQL 数据库名 |
| `MYSQL_USER` | `nevermiss` | MySQL 业务账号 |
| `MYSQL_PASSWORD` | *必填* | MySQL 业务密码（非本机请务必替换） |
| `MYSQL_ROOT_PASSWORD` | *必填* | MySQL root 密码（非本机请务必替换） |
| `MINIO_IMAGE` | `bitnamilegacy/minio:2025.7.23-debian-12-r5` | MinIO 容器镜像，可按需替换为其他 S3 兼容镜像 |
| `MINIO_ROOT_USER` | *必填* | MinIO 访问账号（后端同步用作 `MINIO_ACCESS_KEY`） |
| `MINIO_ROOT_PASSWORD` | *必填* | MinIO 访问密码，**至少 8 位**（后端同步用作 `MINIO_SECRET_KEY`） |
| `MINIO_BUCKET` | `nevermiss-bucket` | 文件与生成文档的默认存储桶名 |

---

## 2. Java 后端核心配置（`nevermiss-admin`）

### 数据库、Flyway 与 Redis

| 环境变量 | 对应 YAML 键 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `NEVERMISS_DB_URL` | `spring.datasource.url` | `jdbc:mysql://localhost:3306/never-miss` | MySQL 连接串（Compose 中自动指向内部 `mysql:3306`） |
| `NEVERMISS_DB_USERNAME` | `spring.datasource.username` | `root`（Compose 为 `nevermiss`） | 数据库用户名 |
| `NEVERMISS_DB_PASSWORD` | `spring.datasource.password` | 留空（必填） | 数据库密码 |
| `NEVERMISS_FLYWAY_ENABLED` | `spring.flyway.enabled` | `true` | 是否在启动时自动运行 Flyway 迁移（`V1`–`V4`） |
| `NEVERMISS_FLYWAY_BASELINE_ON_MIGRATE` | `spring.flyway.baseline-on-migrate` | `true` | 存量旧库自动打基线版本 `1` 并跳过 `V1` |
| `NEVERMISS_FLYWAY_LOCATIONS` | `spring.flyway.locations` | `classpath:db/migration` | 纯结构迁移脚本目录（严禁混入演示种子） |
| `NEVERMISS_DEV_SEED_ENABLED` | `nevermiss.dev-seed.enabled` | 默认 `false`（`dev`/`local` 与 Compose 为 `true`） | 是否幂等写入演示账号 `13800138000` / `NeverMiss123!`（独立于 Flyway 历史，随时可关） |
| `NEVERMISS_REDIS_HOST` | `spring.data.redis.host` | `127.0.0.1`（Compose 为 `redis`） | Redis 主机地址 |
| `NEVERMISS_REDIS_PORT` | `spring.data.redis.port` | `6379` | Redis 端口 |
| `NEVERMISS_REDIS_DATABASE` | `spring.data.redis.database` | `0` | Redis DB 索引 |
| `NEVERMISS_MYBATIS_LOG_IMPL` | `mybatis-plus.configuration.log-impl` | `NoLoggingImpl` | SQL 控制台日志实现；默认关闭防敏感内容进日志 |
| `MINIO_ENDPOINT` | `minio.endpoint` | `http://localhost:9000`（Compose 为 `http://minio:9000`） | 后端访问 MinIO 并签发文件预签名下载链接的地址。**已知边界**：移动端下载直连该地址且受方案 A 出站护栏约束，容器名 `http://minio:9000` 在手机端不可直连且明文主机名会被拦截（详见 [部署指南 — MinIO 可达性](/guide/deployment#在-app-内配置服务器地址-无需重编-apk)） |

### 认证、限流与服务间安全

| 环境变量 | 对应 YAML 键 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `NEVERMISS_JWT_SECRET` | `jwt.secret` | 留空（**必填**） | JWT HS256 签名密钥，**至少 32 字节** |
| `NEVERMISS_JWT_EXPIRATION` | `jwt.expiration` | `86400` | JWT 有效期（秒），默认 24 小时 |
| `NEVERMISS_SERVICE_TOKEN` | `nevermiss.service.token` | 留空（**必填**） | Java 与 AI 双向通信及 `/api/admin/**`、`/internal/**` 共享令牌（必须与 AI 服务 `SERVICE_INTERNAL_TOKEN` 一致） |
| `NEVERMISS_AUTH_PASSWORDLESS_DEMO_ENABLED` | `nevermiss.auth.passwordless-demo-enabled` | `false` | 免密演示登录开关，**严格默认关闭**，生产环境禁止开启 |
| `NEVERMISS_AUTH_RATE_LIMIT_ENABLED` | `nevermiss.auth.rate-limit-enabled` | `true` | 登录防暴力破解限流总开关（超限返回 HTTP `429` + `Retry-After`） |
| `NEVERMISS_AUTH_RATE_LIMIT_WINDOW_SECONDS` | `nevermiss.auth.rate-limit-window-seconds` | `60` | 登录限流统计时间窗口（秒） |
| `NEVERMISS_AUTH_RATE_LIMIT_MAX_ATTEMPTS_PER_IP` | `nevermiss.auth.rate-limit-max-attempts-per-ip` | `15` | 单 IP 每窗口最大登录尝试次数 |
| `NEVERMISS_AUTH_RATE_LIMIT_MAX_ATTEMPTS_PER_MOBILE` | `nevermiss.auth.rate-limit-max-attempts-per-mobile` | `5` | 单手机号每窗口最大登录尝试次数 |

### 通用 Webhook 与入站队列

| 环境变量 | 对应 YAML 键 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `NEVERMISS_WEBHOOK_ENABLED` | `nevermiss.webhook.enabled` | `true` | Webhook 入站总开关，关闭时返回 HTTP `403` |
| `NEVERMISS_WEBHOOK_SECRET_ENCRYPTION_KEY` | `nevermiss.webhook.secret-encryption-key` | 留空（**必填**） | Webhook 密钥 AES-256-GCM 静态加密主密钥，**至少 32 字符**，未配置时拒绝创建和解密 |
| `NEVERMISS_WEBHOOK_MAX_PAYLOAD_BYTES` | `nevermiss.webhook.max-payload-bytes` | `262144` | 单次 Webhook 请求体最大字节数（默认 256 KB，超限返回 HTTP `413`） |
| `NEVERMISS_WEBHOOK_TIMESTAMP_TOLERANCE_SECONDS` | `nevermiss.webhook.timestamp-tolerance-seconds` | `300` | 防重放时间戳容差窗口（秒） |
| `NEVERMISS_WEBHOOK_DEFAULT_ROTATION_GRACE_MINUTES` | `nevermiss.webhook.default-rotation-grace-minutes` | `60` | 轮换密钥时旧密钥默认宽限期（分钟） |
| `NEVERMISS_WEBHOOK_MAX_ROTATION_GRACE_MINUTES` | `nevermiss.webhook.max-rotation-grace-minutes` | `10080` | 轮换宽限期允许配置的最大值（7 天） |
| `NEVERMISS_INGESTION_STREAM_KEY` | `nevermiss.ingestion.stream-key` | `nevermiss:inbound:stream` | 飞书与 Webhook 共用的统一 Redis Stream 名称 |
| `NEVERMISS_INGESTION_CONSUMER_GROUP` | `nevermiss.ingestion.consumer-group` | `nevermiss_inbound_workers` | Stream 消费组名 |
| `NEVERMISS_INGESTION_CONSUMER_NAME` | `nevermiss.ingestion.consumer-name` | `worker_1` | 当前消费者节点名 |

### 飞书、暴露面收敛与 AI 调度

| 环境变量 | 对应 YAML 键 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `FEISHU_MESSAGE_ENABLED` | `feishu.message.enabled` | Compose 为 `false`（模板为 `true`） | 是否启动飞书长连接监听 |
| `FEISHU_APP_ID` | `feishu.app-id` | 留空 | 飞书企业自建应用 App ID |
| `FEISHU_APP_SECRET` | `feishu.app-secret` | 留空 | 飞书企业自建应用 App Secret |
| `SPRING_PROFILES_ACTIVE` | `spring.profiles.active` | 留空（生产可设为 `prod`） | 设为 `dev` 或 `local` 会开启 Swagger UI 与演示种子 |
| `NEVERMISS_CORS_ALLOWED_ORIGINS` | `nevermiss.security.cors.allowed-origins` | 本地 5173/3000/8080 | 允许跨域的精确域名列表（逗号分隔，**禁止 `*`**） |
| `NEVERMISS_ACTUATOR_EXPOSED_ENDPOINTS` | `management.endpoints.web.exposure.include` | `health,info` | 暴露的 Actuator 端点清单 |
| `NEVERMISS_ACTUATOR_HEALTH_SHOW_DETAILS` | `management.endpoint.health.show-details` | `never` | 是否在 `/actuator/health` 中输出底层组件详情 |
| `NEVERMISS_ACTUATOR_PUBLIC_ENDPOINTS` | `nevermiss.security.actuator.public-endpoints` | `health,info` | 允许匿名 GET 的 Actuator 端点（仅允许 `health`/`info`） |
| `NEVERMISS_OPENAPI_ENABLED` | `springdoc.*.enabled` | 默认 `false`（`dev` 为 `true`） | 是否开启 OpenAPI 与 Swagger UI |
| `NEVERMISS_OPENAPI_PUBLIC_ACCESS` | `nevermiss.security.openapi.public-access` | 留空（按 profile 自动判定） | 是否允许匿名访问 Swagger 文档 |
| `NEVERMISS_AI_REQUEST_TIMEOUT_MS` | `ai.service.request-timeout-ms` | `90000` | 后端调 Python AI 的单次请求超时（毫秒） |
| `NEVERMISS_AI_BATCH_LEASE_SECONDS` | `ai.service.agent.batch-lease-seconds` | `300` | AI 批次任务租约时长（秒） |
| `NEVERMISS_AI_BATCH_MAX_ATTEMPTS` | `ai.service.agent.max-attempts` | `3` | 单批次 AI 调用失败最大重试次数（超限进死信） |

---

## 3. Python AI 服务配置（`nevermiss-flashwake-ai`）

| 环境变量 | 默认值 | 说明 |
| --- | --- | --- |
| `DEEPSEEK_API_KEY` | 留空（**调用模型必填**） | OpenAI 兼容模型 API Key；留空时 `/healthz` 可启动，调用模型返回 HTTP `503` |
| `DEEPSEEK_BASE_URL` | `https://api.deepseek.com` | OpenAI 兼容接口地址，可替换为其他兼容服务商 |
| `DEEPSEEK_CHAT_MODEL` | `deepseek-chat` | 默认模型名称（DeepSeek 官方可选 `deepseek-chat` / `deepseek-reasoner`） |
| `DEEPSEEK_EXTRACTION_MODEL` | 留空（回退默认模型） | 群聊提炼专用模型覆盖（推荐非思考模型，快且稳） |
| `DEEPSEEK_SUMMARY_MODEL` | 留空（回退默认模型） | 每日简报专用模型覆盖 |
| `DEEPSEEK_ASSISTANT_MODEL` | 留空（回退默认模型） | 智能助理专用模型覆盖（需要思考链时可单独配 `deepseek-reasoner`） |
| `DEEPSEEK_TIMEOUT_SECONDS` | `60` | 单次大模型请求超时（秒） |
| `DEEPSEEK_MAX_RETRIES` | `2` | 非流式上游瞬态错误（429/5xx）重试次数 |
| `SERVICE_INTERNAL_TOKEN` | 留空（**必填**） | 与 Java 后端一致的双向共享令牌；留空时除 `/healthz` 外全部返回 `401` |
| `BACKEND_API_URL` | `http://127.0.0.1:8080` | AI 助理只读工具回查后端的地址（Compose 中自动设为 `http://backend:8080`） |
| `ASSISTANT_TOOL_TIMEOUT_SECONDS` | `10` | 助理调用后端只读工具的超时时间（秒） |
| `AI_AGENT_MAX_CONCURRENCY` | `4` | 群聊提炼与每日简报最大并发数 |
| `AI_ASSISTANT_MAX_CONCURRENCY` | `8` | 智能助理对话最大并发数 |
| `AI_ASSISTANT_MAX_DURATION_SECONDS` | `120` | 智能助理单次对话最大总耗时（秒） |
| `AI_AGENT_MAX_MESSAGES` | `200` | 单批次最多分析的群消息条数 |
| `AI_AGENT_MAX_HISTORY_TASKS` | `30` | 单批次带入的历史任务参考条数上限 |
| `AI_AGENT_MAX_INPUT_CHARS` | `120000` | 单批次输入文本字符数上限 |
| `AI_AGENT_MAX_OUTPUT_ITEMS` | `50` | 单批次最多输出的任务条目数 |
| `AI_AGENT_MAX_TURNS` | `2` | 单批次受控提炼轮次上限（含至多 1 次校验失败自修复） |
| `AI_ENABLE_DOCS` | `false` | 是否开启 FastAPI `/docs` 与 `/openapi.json`（生产默认关闭） |

---

## 4. Flutter 移动端构建与运行参数（`mobile`）

| 参数 / 环境变量 | 默认值 | 使用方式 |
| --- | --- | --- |
| `NM_API_BASE_URL` | `http://127.0.0.1:8080` | **编译期默认回退地址**（`flutter run/build --dart-define=NM_API_BASE_URL=https://api.example.com`）。安装后可在 App 内（登录页 / 设置页）直接修改并持久化到本机，点击「恢复默认」即回到该值。 |
| `NEVERMISS_KEYSTORE_PATH` | 无（Release 必填） | Android Release 签名 `.jks` 文件路径（若已配置 `key.properties` 则优先读文件） |
| `NEVERMISS_KEYSTORE_PASSWORD` | 无（Release 必填） | Keystore 密码 |
| `NEVERMISS_KEY_ALIAS` | 无（Release 必填） | Key 别名 |
| `NEVERMISS_KEY_PASSWORD` | 无（Release 必填） | Key 密码 |

::: info App 内服务器地址护栏速查
- 仅支持根地址 `scheme://host[:port]`，**暂不支持子路径反向代理**（如 `https://example.com/nevermiss`）。
- 公网部署必须使用有效 `https://`（拒绝公网明文 `http://`，且不提供忽略 TLS 证书错误选项）。
- 局域网 / Tailscale 明文 `http://` 仅放行 `localhost` 与 `127.0.0.1` / `::1` / RFC1918 / `100.64.0.0/10` / `fc00::/7` 的 **IP 字面量**；`*.local`、`nas.lan`、`minio` 等非 IP 主机名走明文会被直接拒绝。
- 本机阅读偏好与下载位置偏好按 `origin 哈希 + accountId` 隔离，切换服务器自动清空旧登录态与页面缓存。
:::
