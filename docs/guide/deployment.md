# 部署指南

本页提供两条部署路线：

- **方式一：Docker Compose 一键部署（推荐）**——无需在本机装 Java、MySQL、Redis、MinIO 或 Python，一条命令拉起全部后端服务，5 分钟即可跑通。
- **方式二：三端源码本地启动**——适合二次开发、断点调试或在本机连 Android 手机运行 Flutter 客户端。

---

## 方式一：Docker Compose 一键部署（推荐）

### 准备条件

部署前请确认机器已安装：

- **Git**
- **Docker** 与 **Docker Compose v2**（可用 `docker compose version` 检查）
- 至少 **2 GB 可用内存** 与顺畅的镜像拉取网络

### 第 1 步：克隆仓库并准备配置文件

```bash
git clone https://github.com/Belief215/NeverMiss.git
cd NeverMiss
cp .env.example .env
```

打开 `.env` 文件，根据你的使用场景决定要改哪些项：

- **仅在本机快速体验**：`.env.example` 里已经填好了本机专用的占位密码和密钥，**什么都不改也能直接启动**（但调用 AI 提炼需要填 `DEEPSEEK_API_KEY`）。
- **想立刻体验 AI 提炼与助理对话**：在 `.env` 里填入你的大模型 Key：
  ```dotenv
  DEEPSEEK_API_KEY=你的真实APIKey
  ```
- **放到局域网或服务器长期使用**：**必须**把 `.env` 里的所有密码、JWT 密钥、服务间令牌和 Webhook 加密主密钥全部换成高强度随机字符串，并关闭演示账号注入。完整清单见 [生产上线安全核对清单](/security/boundaries#生产上线前核对清单)。

::: tip 小提醒：`.env` 不会被提交到 Git
仓库的 `.gitignore` 已经忽略 `.env`，你可以在里面放心填写真实密钥，但切勿手工强行 `git add -f .env`。
:::

### 第 2 步：构建并启动整套服务

```bash
docker compose up -d --build
```

这条命令会自动拉起 5 个容器并按依赖顺序完成初始化：

1. `mysql`（MySQL 8.0，字符集默认 `utf8mb4_unicode_ci`）
2. `redis`（Redis 7，开启 AOF 持久化）
3. `minio`（对象存储，自动创建 `nevermiss-bucket` 存储桶）
4. `ai`（Python FastAPI AI 服务，映射本机 `127.0.0.1:8000`）
5. `backend`（Java 后端，等待前面 4 个服务健康后自动启动，映射本机 `127.0.0.1:8080`；启动时自动运行 **Flyway** 建齐全部 17 张表，并在 `NEVERMISS_DEV_SEED_ENABLED=true` 时幂等写入一个本地演示账号）

查看容器状态，等待全部显示 `healthy`：

```bash
docker compose ps
```

::: details 首次构建觉得慢，或者需要旧版 .doc/.xls 文档转换？
- 首次构建会下载 Maven 与 Python 依赖，视网络情况约需 1–3 分钟，后续增量构建会命中缓存。
- 默认 `WITH_LIBREOFFICE=false`（可省约 500 MB 镜像体积）。如果你需要把 `.doc` / `.xls` 转为现代格式，可在 `.env` 中设为 `WITH_LIBREOFFICE=true` 后重新执行 `docker compose up -d --build backend`。
:::

### 第 3 步：验证服务已经跑通

分别检查 AI 服务和 Java 后端的健康接口：

```bash
curl -fsS http://127.0.0.1:8000/healthz
echo ""
curl -fsS http://127.0.0.1:8080/actuator/health
echo ""
```

预期输出类似：

```json
{"code":200,"data":{"status":"ok","service":"nevermiss-flashwake-ai"}}
{"status":"UP"}
```

### 第 4 步：测试登录拿到访问令牌（JWT）

在默认 Compose 开发配置（`NEVERMISS_DEV_SEED_ENABLED=true`）下，系统已自动准备好本地测试账号：

- **手机号**：`13800138000`
- **密码**：`NeverMiss123!`

执行下面的登录命令验证整条鉴权与数据库链路：

```bash
curl -fsS -X POST http://127.0.0.1:8080/auth/mobile/login \
  -H 'Content-Type: application/json' \
  -d '{"mobile":"13800138000","password":"NeverMiss123!"}'
```

看到返回 `"code":200` 且 `data.token` 不为空，就说明**后端、数据库、Flyway 迁移、Redis 限流与登录鉴权全部工作正常**！

### 常用容器管理命令

```bash
# 查看后端或 AI 实时日志
docker compose logs -f backend
docker compose logs -f ai

# 修改 .env 后重建生效
docker compose up -d --build

# 停止并移除容器（保留数据库和文件数据卷）
docker compose down

# 彻底清空容器和全部本地数据卷（慎用，会删库！）
docker compose down -v
```

---

## 方式二：三端源码本地启动（开发者路线）

如果你需要改代码、跑测试，或把手机连到本机调试 Flutter App，可以按下面步骤独立启动。

### 环境要求

| 组件 | 最低版本要求 |
| --- | --- |
| Java（后端） | JDK 21（仓库自带 `./mvnw`，无需另装 Maven） |
| Python（AI） | Python 3.11+ |
| Flutter（移动端） | Flutter 3.x（CI 使用 `3.47.0`） |
| 中间件 | MySQL 8.0+、Redis 7+、MinIO |

### 1. 准备 MySQL 空库

登录 MySQL 创建空数据库（**务必显式指定 `utf8mb4_unicode_ci`**，与 Flyway 迁移脚本保持一致）：

```sql
CREATE DATABASE IF NOT EXISTS `never-miss`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

不需要手工导入 SQL 建表——后端启动时 Flyway 会自动建表。

### 2. 启动 Python AI 服务（端口 8000）

```bash
cd nevermiss-flashwake-ai
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

编辑 `nevermiss-flashwake-ai/.env`，至少填写 `SERVICE_INTERNAL_TOKEN`（需与后端 `NEVERMISS_SERVICE_TOKEN` 完全一致），如需调用大模型再填写 `DEEPSEEK_API_KEY`：

```bash
# 如果本机开了全局代理，建议加上 NO_PROXY 避免回环请求走代理
NO_PROXY="localhost,127.0.0.1" uvicorn main:app --host 127.0.0.1 --port 8000
```

### 3. 启动 Java 后端（端口 8080）

```bash
cd backend/nevermiss-admin
cp src/main/resources/application.example.yml src/main/resources/application.yml
```

编辑 `application.yml` 或通过环境变量注入数据库连接、`NEVERMISS_JWT_SECRET`（≥32 字节）、`NEVERMISS_SERVICE_TOKEN`、`NEVERMISS_WEBHOOK_SECRET_ENCRYPTION_KEY`（≥32 字符）和 MinIO 凭据，然后以 `dev` 模式启动：

```bash
./mvnw spring-boot:run -Dspring-boot.run.profiles=dev
```

::: info `dev` 模式会自动开启什么？
- 自动开启 Swagger UI（`http://127.0.0.1:8080/swagger-ui/index.html`），方便本机调接口。
- 自动幂等注入演示账号 `13800138000` / `NeverMiss123!`（独立于 Flyway 迁移历史，切回生产模式不会引发校验冲突）。
:::

### 4. 启动 Flutter 移动端（连接本机后端）

```bash
cd mobile
flutter pub get
```

使用 USB 连接 Android 真机或启动模拟器后，直接运行仓库自带的调试脚本：

```bash
./tool/dev-run.sh
# 如果本机连了多台设备，先用 flutter devices 查设备 ID，再指定运行：
./tool/dev-run.sh <device-id>
```

脚本会自动帮你做好两件事：

1. 清理可能干扰本地回环请求的代理环境变量；
2. 执行 `adb reverse tcp:8080 tcp:8080`，让手机上的 App 直接访问 `http://127.0.0.1:8080` 就能连上电脑里的后端。

如果你的后端部署在局域网、Tailscale 或公网 HTTPS 域名下，**不需要重新编译安装包**——直接打开 App 在登录页底部点**「服务器地址」**即可修改（见下方 [在 App 内配置服务器地址](#在-app-内配置服务器地址-无需重编-apk)）。如需修改**编译期默认回退地址**，仍可在运行或打包时传入 `--dart-define`：

```bash
flutter run --dart-define=NM_API_BASE_URL=https://api.example.com
```

---

## 存量旧库升级指南（Flyway 平滑接入）

如果你曾经用早期版本的 `init.sql` 手工建过库，现在升级到 `v0.1.0`：

- 后端默认开启了 `spring.flyway.baseline-on-migrate=true` 且 `baseline-version=1`。
- 首次启动时，Flyway 会自动给现有库打上“基线 V1”标记，**直接跳过 V1 建表脚本**，只顺序执行 `V2`（Webhook 表）、`V3`（密文扩列）和 `V4`（密码哈希列），不会破坏你的存量数据。

::: warning 升级存量库前，建议先做两件事
1. **先备份数据库**（MySQL 的 DDL 会隐式提交事务，出问题无法自动回滚）。
2. 执行下面这条只读检查 SQL，确认你的旧库字符集统一，且早期的 5 项结构变更均已存在：
:::

```sql
-- 1. 查看数据库排序规则（应为 utf8mb4_unicode_ci）
SELECT SCHEMA_NAME, DEFAULT_CHARACTER_SET_NAME, DEFAULT_COLLATION_NAME
FROM information_schema.SCHEMATA
WHERE SCHEMA_NAME = DATABASE();

-- 2. 检查是否已存在 flyway_schema_history
SELECT COUNT(*) AS has_flyway_history
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'flyway_schema_history';

-- 3. 确认 5 项历史演进是否均已存在（各项均应 > 0）
SELECT 'assistant_message.reasoning' AS check_item, COUNT(*) AS ok
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'assistant_message' AND COLUMN_NAME IN ('reasoning', 'thinking_duration_ms')
UNION ALL
SELECT 'extracted_item.idx_created_at', COUNT(DISTINCT INDEX_NAME)
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'extracted_item' AND INDEX_NAME = 'idx_created_at'
UNION ALL
SELECT 'user_ai_daily_summary.uk_user_date', COUNT(DISTINCT INDEX_NAME)
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_ai_daily_summary' AND INDEX_NAME = 'uk_user_date'
UNION ALL
SELECT 'sys_group.owner_columns', COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'sys_group' AND COLUMN_NAME IN ('owner_id', 'owner_name')
UNION ALL
SELECT 'generated_document.table', COUNT(*)
  FROM information_schema.TABLES
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'generated_document';
```

---

## Android 正式版 APK 打包签名

为了避免误把调试签名包发给他人，`v0.1.0` 已**禁止 Release 构建静默回退到 debug 签名**。在执行 `flutter build apk --release` 前，请准备好自己的正式签名证书（`.jks`）：

### 第 1 步：生成签名证书（如还没有）

```bash
keytool -genkey -v -keystore ~/nevermiss-release.jks \
  -keyalg RSA -keysize 2048 -validity 10000 -alias nevermiss-release
```

### 第 2 步：提供签名配置（二选一）

**方式 A：使用本地文件 `mobile/android/key.properties`（已被 `.gitignore` 忽略）**

```bash
cp mobile/android/key.properties.example mobile/android/key.properties
```

填入你的真实路径和密码：

```properties
storeFile=/home/yourname/nevermiss-release.jks
storePassword=你的keystore密码
keyAlias=nevermiss-release
keyPassword=你的key密码
```

**方式 B：在 CI 或终端用环境变量注入**

```bash
export NEVERMISS_KEYSTORE_PATH=/home/yourname/nevermiss-release.jks
export NEVERMISS_KEYSTORE_PASSWORD=你的keystore密码
export NEVERMISS_KEY_ALIAS=nevermiss-release
export NEVERMISS_KEY_PASSWORD=你的key密码
```

### 第 3 步：打包发布包

```bash
cd mobile
# --dart-define=NM_API_BASE_URL 可选，用于设置安装包内置的默认回退地址；
# 安装后也可直接在 App 内随时修改服务器地址。
flutter build apk --release --dart-define=NM_API_BASE_URL=https://api.example.com
```

生成的安装包位于 `mobile/build/app/outputs/flutter-apk/app-release.apk`。

---

## 在 App 内配置服务器地址（无需重编 APK）

安装 App 后，你可以直接把移动端指向自己的局域网、Tailscale 或公网 HTTPS 后端，重启 App 会自动保留配置：

### 1. 未登录时配置（登录页入口）

1. 打开 App，在登录卡片下方找到**「服务器地址」**栏（完整展示当前 `scheme://host[:port]`、来源标记 `默认` / `自定义`，若为明文 `http` 会醒目提示）。
2. 点击进入配置弹窗，输入你的后端根地址（例如 `https://api.example.com` 或 `http://192.168.1.25:8080`）。
3. 推荐先点**「测试连接」**——App 会向 `/actuator/health` 发起独立短超时探测（**不携带登录令牌或 Cookie**），返回 HTTP `200` 且 `status == "UP"` 时显示**「已连通」**。
   - **测试成功不会自动保存**，需手动点击**「保存」**才生效；
   - 如果暂时未通过测试但确认地址无误，点击「保存」会弹出警告提示，确认后允许带警告保存。

### 2. 已登录时切换或恢复默认（设置页入口）

1. 进入**设置 →「服务器连接」→「服务器地址」**打开同一配置弹窗。
2. 修改为其他地址并点击**「保存」**时，系统会明确提示**切换服务器将退出当前账号并清空本机页面缓存**；确认后自动取消在途请求与流式对话、清理旧登录态、保存新地址并退回登录页。
3. 保存规范化后等价的**同一服务器地址**不会退出登录；点击**「恢复默认」**会切回编译期默认地址（如果目标地址与当前不同，同样按切服流程退出当前账号）。

### 3. 地址规则与安全护栏（方案 A）

为了既方便自托管用户内网使用、又杜绝公网凭据明文泄漏，App 在所有出站链路（API、SSE 对话、文件下载、健康探活）统一执行以下护栏（**无绕过开关**）：

| 场景 | 允许写法 | 注意事项 |
| --- | --- | --- |
| **公网部署** | `https://api.example.com`（可带非默认端口） | **必须使用有效 HTTPS 证书**；公网 IP/域名走明文 `http://` 一律拒绝，且 App **不提供忽略证书错误选项**。 |
| **局域网 / NAS / Tailscale** | `http://192.168.1.25:8080`、`http://10.0.0.5:8080`、`http://100.64.x.x:8080`、`http://[fd00::1]:8080` | 明文 `http://` 仅放行 `localhost`、`127.0.0.1`、`::1`、RFC1918 私网、Tailscale（`100.64.0.0/10`）与 IPv6 ULA（`fc00::/7`）的 **IP 字面量**；**非 IP 主机名（如 `*.local`、`nas.lan`、`minio`）走 `http://` 一律不放行**（要用域名请配 `https://`）。 |
| **子路径反向代理** | ❌ **暂不支持** | 仅接受根地址 `scheme://host[:port]`，不支持 `https://example.com/nevermiss` 这类子路径挂载，也不允许带账号凭据（`@`）、查询串（`?`）或锚点（`#`）。 |

::: warning 已知边界：配好服务器地址 ≠ 文件下载一定通（MinIO 可达性）
App 内配置的服务器地址只负责 API 与 AI 助理流量；**群文件与生成文档的下载**会直连后端按 `MINIO_ENDPOINT` 签发的预签名地址，且下载前同样过上述方案 A 出站护栏：
- 默认 Docker Compose 中后端的 `MINIO_ENDPOINT` 是容器内部主机名 `http://minio:9000`——手机端既无法解析 `minio`，明文主机名也会被出站护栏拦截；
- 如果登录、洞察、AI 对话全部正常，唯独点下载失败，请检查后端 `MINIO_ENDPOINT` 是否对手机直连可达并满足协议要求（公网走 `https://`，局域网/Tailscale 走私网 IP `http://`），**无需反复排查 API 服务器地址**。后端文件流统一代理规划在 V1.1 提供。
:::

---

## 局域网或公网访问（HTTPS 反向代理）

默认 `docker-compose.yml` 只把端口绑定在 `127.0.0.1`（本机回环），MySQL / Redis / MinIO 都不暴露宿主机端口。如需在手机上远程访问，建议在前端放一层 Nginx / Caddy 终止 HTTPS，**直接反代到域名根路径 `location /`（暂不支持 `/nevermiss/` 子路径反代）**，只反代 `127.0.0.1:8080`，并且**不要**把 AI 服务 `8000` 端口或数据库端口暴露到公网：

```nginx
server {
    listen 443 ssl http2;
    server_name api.example.com;

    # 限制请求体上限与 Webhook 配置对齐
    client_max_body_size 1m;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # 支持 AI 助理 SSE 流式输出，禁用代理缓冲
        proxy_buffering off;
        proxy_read_timeout 120s;
    }
}
```

配置域名后，记得在 `.env` 中把 `NEVERMISS_CORS_ALLOWED_ORIGINS` 更新为你的真实前端域名。
