# 通用 Webhook 接入指南

通用 Webhook 是 NeverMiss 的**标准消息入站地基**。只要你的外部系统能发 HTTP POST 请求——无论是 GitHub Actions 告警、服务器监控脚本、客服工单通知，还是你自建的微信/钉钉转发桥——都可以直接把消息送进 NeverMiss，交给 AI 自动整理成待办和每日简报。

## 接入流程总览

接入一条外部消息源只需 3 步：

1. **创建来源**：用账号 JWT 调一次创建接口，拿到专属入口地址（`sourceKey`）和签名密钥（`signingSecret`）。
2. **计算签名**：发消息前，用 `signingSecret` 对「时间戳 + 请求体原文」算一个 HMAC-SHA256 签名。
3. **投递消息**：把签名和时间戳放进请求头，向 `POST /webhooks/inbound/{sourceKey}` 发出 JSON 消息。

::: warning 安全提醒：密钥只在创建和轮换时显示一次
系统把 `signingSecret` 经 **AES-256-GCM 加密**后存入数据库，后台列表接口永远只返回脱敏预览（如 `whsec_ab12...ef90`）。创建成功后请立即把 `signingSecret` 保存到你的调用方密钥库中。
:::

---

## 第 1 步：先登录获取 JWT 令牌

如果你刚用本地 Compose 启动服务，可以先用演示账号拿到 JWT（后续操作把 `$TOKEN` 换成你的实际值）：

```bash
TOKEN=$(curl -fsS -X POST http://127.0.0.1:8080/auth/mobile/login \
  -H 'Content-Type: application/json' \
  -d '{"mobile":"13800138000","password":"NeverMiss123!"}' \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['token'])")

echo "JWT 获取成功，前 20 位: ${TOKEN:0:20}..."
```

---

## 第 2 步：创建一个 Webhook 消息源

调用 `POST /group-sources/webhooks` 创建新来源。系统会自动在你的账号下新建对应的群组，并**默认开启 AI 监控**：

```bash
curl -fsS -X POST http://127.0.0.1:8080/group-sources/webhooks \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"name":"生产告警与研发通知"}'
```

### 请求参数

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `name` | 是 | 来源名称（同时作为移动端“群聊”页里的群名称，最长 128 字符） |
| `tenantId` | 否 | 租户标识；不传时自动继承当前账号默认租户 |

### 返回示例（务必立刻保存 `sourceKey` 和 `signingSecret`）

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": "1901234567890123456",
    "sourceKey": "whk_a1b2c3d4e5f6a1b2c3d4e5f6",
    "endpointPath": "/webhooks/inbound/whk_a1b2c3d4e5f6a1b2c3d4e5f6",
    "name": "生产告警与研发通知",
    "groupId": "1901234567890123457",
    "secretPreview": "whsec_9f2a...4c1d",
    "secretVersion": 1,
    "enabled": true,
    "signingSecret": "whsec_9f2a...（仅此一次返回完整 64 位十六进制密钥）"
  }
}
```

---

## 第 3 步：签名并投递消息

### 签名规则（非常关键）

外部系统向 `POST /webhooks/inbound/{sourceKey}` 投递消息时，不需要带用户 JWT，但必须携带两个请求头：

| 请求头 | 格式 | 说明 |
| --- | --- | --- |
| `X-NeverMiss-Timestamp` | Unix 秒级时间戳（如 `1766730000`） | 防重放校验，与服务器时钟偏差默认允许 **±300 秒** |
| `X-NeverMiss-Signature` | `sha256=<64位小写十六进制>` | 计算方式：`HMAC-SHA256(signingSecret, "<timestamp>." + 原始请求体字节)` |

::: tip 避免踩坑的黄金法则
签名必须直接对**即将发出去的那一串原始 JSON 字节**计算！不要先算完签名又让 HTTP 库重新把字典序列化一遍（空格或字段顺序只要多一个字节，服务端验签就会返回 `401`）。
:::

### 可直接运行的投递示例

下面提供三种常用语言的完整示例，把 `SOURCE_KEY` 和 `SIGNING_SECRET` 替换成第 2 步拿到的值即可直接跑：

::: code-group

```bash [Bash (curl + openssl)]
BASE_URL="http://127.0.0.1:8080"
SOURCE_KEY="whk_替换为你的sourceKey"
SIGNING_SECRET="whsec_替换为你的signingSecret"

TS=$(date +%s)
BODY='{"messageId":"demo-msg-001","text":"请张三在明天下午 15:00 前完成发布前回归检查，优先级高","senderId":"ci-bot","senderName":"发布机器人"}'

SIG="sha256=$(printf '%s.%s' "$TS" "$BODY" | openssl dgst -sha256 -hmac "$SIGNING_SECRET" | awk '{print $NF}')"

curl -fsS -X POST "$BASE_URL/webhooks/inbound/$SOURCE_KEY" \
  -H 'Content-Type: application/json' \
  -H "X-NeverMiss-Timestamp: $TS" \
  -H "X-NeverMiss-Signature: $SIG" \
  --data-raw "$BODY"
```

```python [Python 3（零第三方依赖）]
import hashlib
import hmac
import json
import time
import urllib.request

BASE_URL = "http://127.0.0.1:8080"
SOURCE_KEY = "whk_替换为你的sourceKey"
SIGNING_SECRET = "whsec_替换为你的signingSecret"

payload = {
    "messageId": f"py-msg-{int(time.time())}",
    "text": "请李四在周五下班前核对账单并发送汇总报告，优先级高",
    "senderId": "monitor-bot",
    "senderName": "巡检助手",
}

# 固定成 bytes 后同时用于签名和发送，保证字节一模一样
raw_body = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
ts = str(int(time.time()))
digest = hmac.new(
    SIGNING_SECRET.encode("utf-8"),
    ts.encode("utf-8") + b"." + raw_body,
    hashlib.sha256,
).hexdigest()

req = urllib.request.Request(
    f"{BASE_URL}/webhooks/inbound/{SOURCE_KEY}",
    data=raw_body,
    method="POST",
    headers={
        "Content-Type": "application/json; charset=utf-8",
        "X-NeverMiss-Timestamp": ts,
        "X-NeverMiss-Signature": f"sha256={digest}",
    },
)

with urllib.request.urlopen(req, timeout=10) as resp:
    print(resp.status, resp.read().decode("utf-8"))
```

```javascript [Node.js（内置 crypto）]
import crypto from 'node:crypto'

const BASE_URL = 'http://127.0.0.1:8080'
const SOURCE_KEY = 'whk_替换为你的sourceKey'
const SIGNING_SECRET = 'whsec_替换为你的signingSecret'

const rawBody = JSON.stringify({
  messageId: `node-msg-${Date.now()}`,
  text: 'CI 告警：支付回调单测失败，请研发在今天 18:00 前排查修复',
  senderId: 'github-actions',
  senderName: 'CI 机器人'
})

const ts = String(Math.floor(Date.now() / 1000))
const sig =
  'sha256=' +
  crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(`${ts}.${rawBody}`, 'utf8')
    .digest('hex')

const res = await fetch(`${BASE_URL}/webhooks/inbound/${SOURCE_KEY}`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'X-NeverMiss-Timestamp': ts,
    'X-NeverMiss-Signature': sig
  },
  body: rawBody
})

console.log(res.status, await res.text())
```

:::

### 成功响应示例

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "accepted": true,
    "sourceKey": "whk_a1b2c3d4e5f6a1b2c3d4e5f6",
    "groupId": "1901234567890123457",
    "messageId": "demo-msg-001",
    "idempotencyKey": "webhook:whk_...:demo-msg-001",
    "streamId": "1766730001234-0",
    "matchedKeySlot": "active"
  }
}
```

> `matchedKeySlot` 会告诉你这次验签命中的是当前主密钥（`active`）还是轮换宽限期内的旧密钥（`previous`），非常方便你排查上游是否已经切换完新密钥。

---

## 载荷字段与当前能力边界

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `messageId` | **是** | 外部系统的唯一消息 ID。重复发送同一个 `messageId` 会被幂等去重，不会重复建任务。 |
| `text` | **是** | 文本消息正文。 |
| `messageType` | 否 | 默认为 `text`。**`v0.1.0` 当前仅支持 `text`**，传入 `image` / `file` / `folder` 会直接返回 `HTTP 400`。 |
| `senderId` | 否 | 发送者外部 ID，不传默认为 `webhook_bot`。 |
| `senderName` | 否 | 发送者昵称（会同步给 AI 作为上下文，提升负责人识别准确率）。 |
| `parentId` | 否 | 回复的父消息 ID（用于关联上下文）。 |
| `eventId` | 否 | 外部事件流水号。 |

::: warning 为什么暂不支持 Webhook 附件？
外部附件如果允许直接拉取任意 URL，容易引入 SSRF 内网探测风险，需要独立的下载白名单与签名上传链路。因此在 `v0.1.0` 中我们明确先只开放纯文本消息，传入附件类型会直接拒收（`HTTP 400`），且后台文件同步任务不会因此产生队头阻塞。
:::

---

## 管理来源与零停机轮换密钥

所有管理接口都使用账号 JWT（请求头 `Authorization: Bearer <TOKEN>`）：

### 1. 查看当前账号的 Webhook 列表

```bash
curl -fsS http://127.0.0.1:8080/group-sources/webhooks \
  -H "Authorization: Bearer $TOKEN"
```

### 2. 暂停或恢复某个来源

停用后，该来源对应的入站请求会立即被拒收（返回 `HTTP 401`），且移动端群聊状态同步更新：

```bash
curl -fsS -X PUT http://127.0.0.1:8080/group-sources/webhooks/{sourceId}/status \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"enabled":false}'
```

### 3. 零停机平滑轮换密钥（宽限期双密钥）

怀疑密钥泄露或定期换钥时，调用轮换接口：

```bash
curl -fsS -X POST http://127.0.0.1:8080/group-sources/webhooks/{sourceId}/rotate-secret \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"gracePeriodMinutes":60}'
```

- `gracePeriodMinutes` 不传时默认 **60 分钟**（上限 `10080` 分钟即 7 天）：宽限期内**新旧两把密钥同时有效**，你可以从容更新发送方配置，业务零中断。
- 如果确认密钥已泄露需要**立刻作废旧密钥**，传 `{"gracePeriodMinutes": 0}` 即可。

---

## 常见 HTTP 状态码速查

| HTTP 状态码 | 含义 | 常见原因与排查 |
| --- | --- | --- |
| `200` | 已接收并入队 | 正常进入 `nevermiss:inbound:stream`，等待消费与 AI 分析。 |
| `400` | 请求载荷不合法 | JSON 格式错误、缺少 `messageId` 或 `text`，或传入了未支持的 `image`/`file`/`folder` 类型。 |
| `401` | 鉴权或验签失败 | `sourceKey` 不存在或已禁用、缺少签名头、时间戳超过 `±300s` 容差、或签名原文与实际发送字节不一致（统一返回 401 以防枚举合法 `sourceKey`）。 |
| `403` | 通道已关闭 | 后端配置 `NEVERMISS_WEBHOOK_ENABLED=false`。 |
| `413` | 请求体过大 | 超过 `NEVERMISS_WEBHOOK_MAX_PAYLOAD_BYTES`（默认 **256 KB**）。服务端在读取流阶段即中断拒收，保护内存。 |
