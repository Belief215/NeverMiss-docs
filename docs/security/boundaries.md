# 安全边界与生产清单

NeverMiss `v0.1.0` 在设计上遵循 **Fail-closed（默认关闭 / 缺关键配置直接拒绝，绝不悄悄降级）** 原则。在把服务部署到本机以外的任何环境之前，请先花 3 分钟了解它的安全边界并走完上线核对清单。

## 一句话看懂适用场景

- **适合**：个人自建、工作室或小团队部署在公司内网、VPN 或受控私有服务器上使用。
- **暂不适合直接裸奔**：面向全公网陌生用户开放自助注册、找回密码的多租户商业 SaaS 平台。

---

## v0.1.0 已落地的七道默认安全防线

| 安全领域 | 默认保护机制 | 通俗解释 |
| --- | --- | --- |
| **账号登录鉴权** | 默认强制 BCrypt 密码校验；免密演示开关严格默认关闭；所有失败统一返回 `401`（含恒定耗时占位校验）；IP + 手机号双维度限流超限返回 `429` + `Retry-After` | 攻击者既不能免密进门，也无法通过报错文案或响应快慢猜出“哪个手机号注册过”，暴力撞库也会立刻被限流挡住。 |
| **通用 Webhook 防护** | 读取请求体前先检查大小，流式超过 256 KB 立刻中断返回 `413`；常量时间 HMAC-SHA256 验签 + `±300s` 防重放；密钥经 AES-256-GCM 密文落库 | 别人发超大垃圾包打不爆内存，抓包重放也过不了时间戳校验，哪怕数据库意外泄漏也看不到明文签名密钥。 |
| **服务间与运维隔离** | Python AI 所有业务路由、Java `/internal/**` 与 `/api/admin/**`（死信队列管理）均强校验 `X-Service-Token` | 普通登录用户的 JWT 绝对碰不到 AI 内部工具和后台死信运维接口。 |
| **敏感日志收敛** | MyBatis-Plus 控制台 SQL 日志默认关闭（`NoLoggingImpl`）；密钥字段排除出 `toString` | 聊天正文、手机号、Webhook 密钥不会悄悄印进容器日志里。 |
| **攻击面默认收紧** | 遗留无鉴权 `/ws/**`、`/group/**` 已关闭；Swagger 生产默认关闭；Actuator 仅公开 `health`/`info`；CORS 禁止通配符 `*` | 没用到或仅限开发的调试入口默认全部上锁。 |
| **Android 正式签名护栏** | 禁止 Release 构建回退 debug 签名，缺少外部 keystore 直接报错中止 | 避免一时疏忽把调试签名的安装包分发出去。 |
| **移动端全出站明文护栏（方案 A）** | App 内支持改服务器地址，Android `network_security_config` 在 OS 层放行明文以兼容私网/Tailscale CIDR（iOS 仅启 `NSAllowsLocalNetworking` 禁用 `NSAllowsArbitraryLoads`），全出站链路（API / SSE / 下载 / 探活）统一经 `ServerUrlValidator` 强拦截并禁 3xx 重定向、不忽略证书错误 | 公网必须走有效 HTTPS；局域网/Tailscale 明文只认私网 IP 字面量（`*.local`/`nas.lan`/`minio` 等主机名明文不放行）；切服先清旧 JWT 与缓存再保存新地址。 |

---

## 当前明确的非目标与已知边界

为了让使用者清楚界限，以下能力在 `v0.1.0` 中**有意未内置**，部分已列入 V1.1+ 规划：

1. **无公网自助账号体系**：不包含手机号注册、短信 OTP 验证码、邮箱验证与自助找回密码。自托管账号与密码哈希由管理员直接在数据库维护。
2. **Webhook 暂不支持附件**：`POST /webhooks/inbound/{sourceKey}` 当前只接收 `text` 文本消息，传入 `image` / `file` / `folder` 会返回 `HTTP 400`。
3. **移动端不支持子路径反代与非 IP 局域网明文**：App 仅接受根地址 `scheme://host[:port]`；局域网/Tailscale 走明文 `http://` 必须填私网 IP 字面量（`*.local`/`nas.lan`/`minio` 等主机名明文不放行），公网必须使用有效 `https://`。
4. **MinIO 文件下载需对手机可达**：配好 App 服务器地址只覆盖 API 与 AI 对话，文件下载直连 `MINIO_ENDPOINT` 签发的预签名地址且同样受方案 A 出站护栏限制（Compose 默认 `http://minio:9000` 不可直连）。后端文件流代理规划在 V1.1。
5. **高并发专项优化延后至 V1.1**：例如热点列表批量聚合查询、Redis Stream 长期未确认消息（PEL）巡检回收、AI HTTP 连接池复用等优化项计划在 V1.1 推进。

---

## 生产上线前核对清单

把 NeverMiss 部署到云服务器或团队共享环境前，请逐项勾选确认：

- [ ] **1. 替换全部 `.env.example` 占位凭据**
  用高强度随机值替换 `MYSQL_PASSWORD`、`MYSQL_ROOT_PASSWORD`、`MINIO_ROOT_PASSWORD`、`NEVERMISS_JWT_SECRET`（≥32 字节）、`NEVERMISS_SERVICE_TOKEN` 和 `NEVERMISS_WEBHOOK_SECRET_ENCRYPTION_KEY`（≥32 字符）。
  > 快捷生成随机密钥命令：`openssl rand -hex 32`
- [ ] **2. 关闭演示种子并清理演示账号**
  设置 `NEVERMISS_DEV_SEED_ENABLED=false`。如果库里之前已经写入过本地演示账号 `13800138000`，请手动执行下方清理 SQL（关闭开关只阻止后续再写入，不会自动删已有记录）。
- [ ] **3. 确认登录保护全开**
  确认 `NEVERMISS_AUTH_PASSWORDLESS_DEMO_ENABLED=false` 且 `NEVERMISS_AUTH_RATE_LIMIT_ENABLED=true`。
- [ ] **4. 收紧域名与网络暴露面**
  将 `NEVERMISS_CORS_ALLOWED_ORIGINS` 改为实际可信前端域名，保持 `SPRING_PROFILES_ACTIVE=prod`（或留空默认基线）。**只通过 HTTPS 反向代理暴露后端 `8080`**，严禁把 MySQL `3306`、Redis `6379`、MinIO `9000` 或 Python AI `8000` 直接暴露到公网。
- [ ] **5. 定期轮换 Webhook 密钥**
  遇到上游泄露或定期安全巡检时，使用 `POST /group-sources/webhooks/{sourceId}/rotate-secret` 完成密钥轮换（紧急情况设 `gracePeriodMinutes: 0` 立即作废旧密钥）。
- [ ] **6. 严防本地密钥进 Git**
  确保 `.env`、`application.yml`、`mobile/android/key.properties` 及 `*.jks` / `*.keystore` 仅保存在受控环境或密码管理器中。

---

## 自托管账号维护常用 SQL

### 清理本地演示账号（`13800138000`）

```sql
DELETE FROM `sys_user` WHERE `id` = 1000000000000000002;
DELETE FROM `sys_account` WHERE `id` = 1000000000000000001;
```

### 为自己创建账号或重置密码（生成 BCrypt 哈希）

你可以使用任意标准 BCrypt 工具生成 `$2a$` / `$2b$` 哈希（例如用本机或临时 Python / OpenSSL / `htpasswd` 工具）：

```bash
# 方式 1：使用 apache2-utils 的 htpasswd（注意把输出里的 $2y$ 改为 $2a$ 兼容性最好）
htpasswd -nbBC 10 "" "替换为你的强密码" | tr -d ':\n' | sed 's/^\$2y\$/\$2a\$/'

# 方式 2：使用 Python bcrypt（需 pip install bcrypt）
python3 -c 'import bcrypt; print(bcrypt.hashpw(b"替换为你的强密码", bcrypt.gensalt(rounds=10)).decode())'
```

拿到哈希字符串后，直接写入或更新 `sys_account`：

```sql
-- 新增管理员账号示例（按实际替换手机号、哈希与昵称）
INSERT INTO `sys_account` (`id`, `mobile`, `password_hash`, `nickname`, `status`, `created_at`, `updated_at`)
VALUES (1000000000000000101, '13900001111', '$2a$10$替换为刚生成的BCrypt哈希', '我的账号', 1, NOW(), NOW());

-- 或者为已有账号修改密码
UPDATE `sys_account`
SET `password_hash` = '$2a$10$替换为刚生成的BCrypt哈希', `updated_at` = NOW()
WHERE `mobile` = '13900001111';
```

---

## 漏洞私密披露

如果你在 NeverMiss 中发现了潜在安全问题，**请不要直接在公开 Issue 或 PR 中贴出可利用细节**，以免影响其他自托管用户。

请通过主仓库 GitHub 页面的 **Security → Advisories → Report a vulnerability** 提交私密报告，并尽量附带：

- 影响范围（后端 / 移动端 / AI 服务 / 部署配置）
- 复现步骤或最小 PoC
- 建议修复方向（如有）

维护者会在确认问题后尽快修复并发布安全补丁。
