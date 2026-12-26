# 常见问题（FAQ）

这里收集了自托管部署、消息接入、AI 调优和真机联调过程中最常遇到的问题，按场景分组方便直接检索（也可以按右上角「搜索手册」输入关键词或错误码快速定位）。

---

## 一、部署与容器问题

### 1. 启动 `docker compose up -d --build` 很慢，或者报错镜像/依赖拉取超时？

- 首次构建需要拉取 MySQL、Redis、MinIO、Python、Java 基础镜像，并在容器内下载 Maven 和 pip 依赖，国内直连网络偶尔会出现瞬时超时。
- 可以重新执行一次 `docker compose up -d --build`（已拉取的镜像层和缓存会自动复用，无需从头来）。
- 也可以为 Docker 引擎配置可用的镜像加速器，或在 `.env` 中保持 `WITH_LIBREOFFICE=false`（省去约 500 MB 的 LibreOffice 下载）。

### 2. 为什么我在宿主机用 Navicat / redis-cli 连不上 Compose 里的 MySQL 和 Redis？

这是**刻意的安全设计**。`docker-compose.yml` 默认不把 MySQL (`3306`)、Redis (`6379`)、MinIO (`9000`) 映射到宿主机端口，既避免与你电脑上原有的数据库端口冲突，也缩小暴露面。

如果你确实需要在本机临时排查数据库或 Redis，可以直接进容器操作：

```bash
# 进入 MySQL 命令行（把密码换成 .env 里的 MYSQL_PASSWORD）
docker compose exec mysql mysql -unevermiss -p never-miss

# 进入 Redis 命令行
docker compose exec redis redis-cli
```

### 3. `.env` 改了配置，为什么重启容器没生效？

`docker compose restart` **不会重新读取修改后的 `.env` 变量**。改完 `.env` 后必须执行：

```bash
docker compose up -d
```

---

## 二、登录与账号问题

### 4. 登录接口一直返回 `HTTP 401（手机号或密码错误）`？

请按下面 3 点依次检查：

1. **演示账号是否已注入**：如果你把 `NEVERMISS_DEV_SEED_ENABLED` 改成了 `false`，演示账号 `13800138000` 不会自动创建，需要按 [自托管账号维护](/security/boundaries#自托管账号维护常用-sql) 自行建号。
2. **密码是否正确**：本地演示账号默认口令为 **`NeverMiss123!`**（注意大小写和感叹号）。
3. **老库升级后是否缺少密码哈希**：`v0.1.0` 移除了默认免密登录，如果你是从极早期版本升级的旧账号且 `sys_account.password_hash` 为空，请按 [生成 BCrypt 哈希](/security/boundaries#为自己创建账号或重置密码生成-bcrypt-哈希) 补写密码哈希。

### 5. 登录返回 `HTTP 429（登录尝试过于频繁）` 怎么办？

这是登录防暴力破解限流触发了保护（默认 60 秒内单手机号最多 5 次、单 IP 最多 15 次）。查看响应头里的 `Retry-After` 秒数，等待冷却结束后即可重试；本地压测或调试时可在 `.env` 中调大 `NEVERMISS_AUTH_RATE_LIMIT_MAX_ATTEMPTS_PER_*`。

### 6. 手机端用着用着突然自动退回到登录页？

JWT 默认有效期为 24 小时（`NEVERMISS_JWT_EXPIRATION=86400`）。当令牌过期或后端重启更换了 `NEVERMISS_JWT_SECRET` 后，接口返回 `401`，App 会自动清理过期登录态并安全退回登录页，重新输入手机号密码登录即可。

---

## 三、通用 Webhook 与飞书问题

### 7. 调用 Webhook 投递接口返回 `HTTP 401`，但密钥明明是对的？

90% 的情况来自以下 3 个原因：

1. **签名用的字符串和实际发出去的字节不一样**：例如先对 `json.dumps(data)` 算了签名，发送时又让库重新序列化了一次（多了空格或转义差异）。请务必先转成固定字节串 `raw_body`，签名和发送都用同一份 `raw_body`（参考 [Webhook 示例](/guide/webhook#可直接运行的投递示例)）。
2. **时间戳偏差太大**：`X-NeverMiss-Timestamp` 必须是**秒级**（10 位数字），不是毫秒级（13 位）！且发送方机器时间与服务器时间差不能超过 `300` 秒。
3. **签名头少了前缀**：`X-NeverMiss-Signature` 必须带 `sha256=` 前缀，后面跟 64 位十六进制摘要。

### 8. Webhook 返回 `HTTP 413` 或 `HTTP 400`？

- **`413`**：单条请求体超过了 `NEVERMISS_WEBHOOK_MAX_PAYLOAD_BYTES`（默认 `262144` 字节即 256 KB）。请精简载荷内容，或在确有需要时调大该环境变量。
- **`400`**：检查 JSON 语法是否合法、是否漏传必填字段 `messageId` 和 `text`；或者传入了当前尚未支持的 `messageType`（`v0.1.0` 仅支持 `text`，传入 `image`/`file`/`folder` 会被明确拒收）。

### 9. 为什么创建 Webhook 来源时后端报错失败？

检查 `.env` 或 `application.yml` 中的 `NEVERMISS_WEBHOOK_SECRET_ENCRYPTION_KEY` 是否已配置且长度 **≥ 32 个字符**。后端采用 Fail-closed 策略，未配置合法加密主密钥时会拒绝落库，绝不降级存明文。

### 10. 飞书机器人拉进群了，为什么没有收到任务提炼？

1. 打开手机端「群聊」页，确认已经**手动开启该群的监控开关**（机器人入群后默认关闭监控，防止打扰）。
2. 检查 `.env` 里是否填入了有效的 `DEEPSEEK_API_KEY`。
3. 确认消息不是纯“好的 / 收到 / 哈哈”这类无行动项的闲聊（会被 L1 过滤或 AI 判定为无需建任务）。

---

## 四、AI 服务与本地代理问题

### 11. 后端调用 AI 返回 `HTTP 503` 或 `HTTP 401`？

- **返回 `503`**：通常是 `.env` 里的 `DEEPSEEK_API_KEY` 留空，或者你的大模型账户余额不足 / API 地址不可达。
- **返回 `401`**：Java 后端的 `NEVERMISS_SERVICE_TOKEN` 与 Python AI 服务的 `SERVICE_INTERNAL_TOKEN` **不一致或有一端留空**。两者必须完全一致。

### 12. 本地源码启动 Python AI 服务或跑测试时报错 `SOCKS proxy / socksio` 或访问本机 `127.0.0.1` 超时？

如果你的开发机开启了全局代理（环境变量里存在 `ALL_PROXY=socks://...`、`http_proxy` 或带方括号的 `NO_PROXY=[::1]`），`httpx` / `openai` 客户端在回查本机后端 `127.0.0.1:8080` 时可能会误走代理。

启动前显式把本机回环加入 `NO_PROXY` 即可：

```bash
NO_PROXY="localhost,127.0.0.1" uvicorn main:app --host 127.0.0.1 --port 8000
```

---

## 五、数据库迁移（Flyway）问题

### 13. 我先用开发模式启动过，后来把 `NEVERMISS_DEV_SEED_ENABLED` 改成 `false` 或切到生产模式，Flyway 会不会校验报错起不来？

**不会！** `v0.1.0` 已把开发演示账号种子完全独立于 `flyway_schema_history`（由 `DevDemoSeedRunner` 单独执行），Flyway 只管理纯结构脚本 `V1`–`V4`。随时关闭演示种子或切换 Spring Profile 都不会影响 Flyway 启动校验。只需记住手动执行 `DELETE` 清理库里已写入的演示账号即可。

### 14. 存量旧库启动时报错 `Illegal mix of collations`？

NeverMiss 的 Flyway `V1`–`V4` 表统一使用 `utf8mb4_unicode_ci`。如果历史库误用了 MySQL 8.0 默认的 `utf8mb4_0900_ai_ci`，联表查询字符串列时可能触发排序规则冲突。建议建库前显式指定 `COLLATE utf8mb4_unicode_ci`，或先将存量表排序规则统一后再升级。

---

## 六、移动端连接、调试与打包问题

### 15. USB 连上 Android 真机后，App 提示连接不上 `127.0.0.1:8080`？

手机上的 `127.0.0.1` 指的是手机自己而不是你的电脑。按部署方式二选一即可：

- **连电脑本机后端调试**：使用仓库自带脚本启动，会自动执行 `adb reverse tcp:8080 tcp:8080` 把手机的 8080 端口转发到电脑：
  ```bash
  cd mobile
  ./tool/dev-run.sh
  ```
- **连局域网 / Tailscale / 云服务器后端**：**无需重新编译**，直接打开 App，在登录页底部点**「服务器地址」**（或登录后在设置 →「服务器连接」→「服务器地址」）填入服务端地址并先点「测试连接」验证即可；如需改编译期默认值再传 `--dart-define=NM_API_BASE_URL=https://你的地址`。

### 16. 执行 `flutter build apk --release` 报错缺少签名配置？

这是 `v0.1.0` 的安全保护（禁止 Release 包静默使用不安全的 debug 签名）。请按 [Android 正式版 APK 打包签名](/guide/deployment#android-正式版-apk-打包签名) 生成 `.jks` 并配置 `mobile/android/key.properties` 或 `NEVERMISS_KEYSTORE_*` 环境变量后重新构建。

### 17. 在 App 里填了局域网域名（如 `http://nas.lan:8080`、`http://mybox.local:8080`）、公网 `http://` 或带子路径的地址提示被拒绝？

这是移动端**方案 A（代码级护栏）**的主动拦截，**没有强制绕过开关**：

1. **局域网 / Tailscale 走明文 `http://` 请直接填私网 IP 字面量**（如 `http://192.168.1.25:8080`、`http://10.0.0.5:8080`、`http://100.64.x.x:8080`、`http://[fd00::1]:8080`）。`*.local`、`nas.lan`、`minio` 等非 IP 主机名不允许走明文 `http://`；若希望用域名访问，请配置有效 `https://` 证书。
2. **公网地址必须使用 `https://`**（不支持公网明文 `http://`，也不提供忽略自签名/过期证书错误选项）。
3. **暂不支持子路径反向代理**：必须填写根地址 `scheme://host[:port]`，不能填 `https://example.com/nevermiss`（请使用独立子域名如 `https://nevermiss.example.com`）。

### 18. App 里服务器地址显示「已连通」，登录和 AI 助理都正常，为什么点下载文件却失败？

请先排查 **MinIO 对象存储可达性**，而不是反复怀疑 API 服务器地址配错了：

- App 里的文件下载直连后端按 `MINIO_ENDPOINT` 签发的预签名 URL，且下载链路同样执行方案 A 出站护栏；
- 默认 `docker-compose.yml` 里后端配置的是内部容器名 `MINIO_ENDPOINT=http://minio:9000`——手机既无法解析 `minio`，非 IP 主机名走明文也会被出站护栏拦截；
- 如果公网下 MinIO 签发了公网 `http://` 链接，同样会被下载护栏拦截。

**当前处理方式**：让 `MINIO_ENDPOINT` 指向手机可直连且符合协议的地址（公网走 `https://`，局域网/Tailscale 走私网 IP `http://192.168.x.x:9000`）。通过后端统一代理文件流（无需暴露 MinIO）已规划在 V1.1。

### 19. 在设置页修改服务器地址或点「恢复默认」后为什么退出登录了？不同服务器的偏好会串吗？

- **为什么会退出**：不同自托管实例的账号体系和 JWT 密钥相互独立。为防止旧服令牌发往新服或旧页面缓存混入新服，切服时会按顺序取消在途请求/SSE/下载、清空旧登录态与页面缓存，再保存新地址并退回登录页。如果保存的是规范化后等价的**同一服务器地址**，则不会退出登录。
- **偏好不会串**：AI 阅读偏好与下载目录偏好均按 **`服务器 origin 哈希 + accountId`** 双维度隔离存储，同一设备切换两台服务器（即使账号 ID 碰巧相同）也不会互相覆盖，存量老版本升级后也会自动无损保留原默认服偏好。
