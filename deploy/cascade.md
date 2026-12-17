---
title: Cascade 部署者文档
description: Cascade 边缘代理的运行前提、从零部署、配置项表、端口暴露、启停升级、部署验证与故障对照。
order: 1
tags:
  - cascade
  - deployment
updatedAt: 2026-11-08
---

# Cascade — 部署

Cascade 是 Rusted Warfare 群组服务器的边缘反向代理：玩家唯一公网入口，接收客户端连接、按房间码路由到后端、转发原生协议帧，并提供房间目录与 `/goto` 跳服。后端是独立的 Avalon 实例；房间与对局行为由后端负责。

## 运行前提

| 项 | 要求 |
|---|---|
| 运行时 | Go 1.26.10+ 构建的静态二进制（`go.mod`）；数据库迁移 SQL 已 `go:embed` 编入二进制（`internal/database/migrate.go::migrationsFS`），任意工作目录可启动，无需随附迁移目录 |
| 数据库 | SQLite（默认，`db_path`）或 MySQL（`mysql_dsn`） |
| Redis | 可选（玩家认证缓存：`redis_addr` 等） |
| Armorial | 可选（玩家认证/认领：`hrpauth_url` 等） |
| 后端 | 必需：至少一个 Avalon（`backends` + `default_backend_id`，见 [Avalon 部署者文档](./avalon.md)） |
| 签名密钥 | 必需：Ed25519 PKCS#8 私钥（`proxy_private_key_path`，权限 0600） |
| mTLS 材料 | 仅当存在 `pinned`/`mtls` 传输的后端：`backend_client_cert` / `backend_client_key`（0600）/ `backend_ca_pool` |
| 进程监督 | 编排形态归 Tinyvisor（`deploy-manifest.yaml` 声明 `manager: tinyvisor`，`restart_policy: unless-stopped`、`auto_start: true`） |

版本号仓库未声明（无版本 tag；`config.go` 的 `configVersion=3` 是配置 schema 版本，不是服务版本）。

## 从零部署

```sh
go build -o build/cascade ./cmd/cascade

# 运行目录
mkdir -p data
openssl genpkey -algorithm ed25519 -out proxy-ed25519-key.pem
chmod 600 proxy-ed25519-key.pem
cp config.example.yaml config.yaml
# 编辑 config.yaml：default_backend_id、backends、proxy_private_key_path
./build/cascade        # 首次试运行也可 go run ./cmd/cascade
```

- `config.yaml` 不存在时首启自动生成默认配置（**不含后端**）；默认后端与签名密钥必须启动前配置，程序不自动猜测后端地址。
- 启动时，旧配置按版本迁移到 v3。v2 → v3 保留已有的 `lobby_room_chooser` 设置，缺失时补为 `true`。启用 `require_chat_sign_in` 时，默认大厅主入口会在玩家登录后显示房间选择弹窗。后端自行处理弹窗的部署可显式设为 `false`。迁移先以 0600 权限备份原文件（例如 `config.yaml.bak.v2-*`），再原子替换配置。回滚到只支持 v2 的二进制前，先恢复对应的 v2 配置备份。
- 相对路径先按工作目录、再按可执行文件所在目录解析；已存在的 `config.yaml` 与 `db_path` 从任一位置读取，新文件创建在工作目录。
- 从 MCAGS-RW 升级：默认 SQLite 路径已改为 `data/cascade.db`（旧库 `data/rwgin.db` 需迁移或显式设置 `db_path`）；`proxy_issuer`、`hrpauth_service_name` 与后端 preamble magic 均已变更，需与后端同步更新并重新签发令牌。

## 配置项表

配置在 `config.yaml`（schema `version: 3`），启动时读取；仓库未声明热加载机制，改动重启生效。全部键以 `config.example.yaml` 为准：

### 监听与存储

| 键 | 默认 | 作用 |
|---|---|---|
| `version` | 2 | 配置 schema 版本 |
| `game_listen_addr` | ":5123" | 游戏 TCP 监听（RW 客户端连入） |
| `http_listen_addr` | ":8080" | 管理/门面 HTTP 监听 |
| `db_type` | "sqlite" | sqlite 或 mysql |
| `db_path` | "data/cascade.db" | sqlite 时生效 |
| `mysql_dsn` | — | mysql 时的 DSN |
| `redis_addr` / `redis_password` / `redis_db` / `redis_prefix` | — | 可选，玩家认证缓存 |

### 认证与代理行为

| 键 | 默认 | 作用 |
|---|---|---|
| `hrpauth_url` / `hrpauth_client_id` / `hrpauth_client_secret` | — | 可选，Armorial 玩家认证/认领 |
| `hrpauth_service_name` | "Cascade" | Armorial 服务名 |
| `hrpauth_relay_prefix` | "/rusted-warfare" | Armorial relay 前缀 |
| `presence_ttl_sec` | 120 | presence TTL |
| `register_timeout_sec` | 5 | 注册超时 |
| `read_timeout_sec` | 90 | 读超时 |
| `max_connections` | 0 | 连接数上限，0 = 不限制 |
| `chat_rate_limit` | 5 | 聊天速率限制 |
| `require_chat_sign_in` | false | 由 Armorial 验证账号，使用 Redis 保存登录状态；聊天或执行命令前须登录 |
| `chat_registration_url` | — | 启用登录门槛时必填，填写玩家可访问的注册页面 |
| `command_cutover` | false | 要求启用登录门槛，并仅向命令目录摘要匹配的 Avalon 后端转发 |

### 后端与传输

| 键 | 默认 | 作用 |
|---|---|---|
| `default_backend_id` | 必填 | 无房间码连接与大厅的落点 |
| `backends[].id` | 必填 | 必须等于后端的 backendId（JWT aud） |
| `backends[].control_url` | 必填 | 后端控制面；明文必须 `http://`，mTLS 必须 `https://` |
| `backends[].game_address` | 必填 | 后端游戏口（只需对代理可达） |
| `backends[].prefixes` | — | 房间码前缀路由 |
| `backends[].trust_mode` | — | 按后端实际配置声明：open / ip / pinned |
| `backends[].tls_mode` | "auto" | auto / mtls / plain；auto 按 trust_mode 推导（open/ip→plain，pinned→mtls，缺失或无法解析→mtls，失败即关闭，绝不静默降级明文）；plain 与 trust_mode pinned 冲突时启动报错 |
| `backends[].jump_port` | — | 代理为该后端额外监听的公开跳转端口（>0 生效） |
| `public_game_host` | "" | vanilla 客户端可达的公网主机名/IP；**留空 = 整体关闭大厅跳转**（`/goto` 被拒绝） |

### 身份与探测

| 键 | 默认 | 作用 |
|---|---|---|
| `proxy_issuer` | "cascade" | 代理 JWT issuer |
| `proxy_key_id` | — | 签名密钥 ID |
| `proxy_private_key_path` | — | Ed25519 PKCS#8 私钥路径（0600） |
| `backend_client_cert` / `backend_client_key` / `backend_ca_pool` | — | 仅 mtls 后端需要；私钥不允许 group/other 可读 |
| `health_interval_sec` | 5 | 后端健康探测间隔 |
| `room_snapshot_interval_sec` | 5 | 房间快照刷新间隔 |
| `pending_session_timeout_sec` | 5 | pending 会话超时 |

### 命令切换

先部署支持共享命令目录的 Cascade 和 Avalon 版本。通过 Cupbearer 部署时，在清单的 `baremetal.artifact.local_versions` 登记产物，再用部署请求的 `target_versions` 选定版本，保留上一版本供回滚。生产 Avalon 带 helper，以 `/v1/health` 返回 200 为就绪条件。

为 Cascade 配置 Redis、Armorial 服务账号和玩家注册地址，并先确认测试账号能够登录。切换时配对启用 Cascade 的 `require_chat_sign_in`、`command_cutover` 与 Avalon 的 `commandCutover`。Avalon 的健康响应应包含匹配的 `playerCommandCatalog` 摘要，Cascade 的 `/readyz` 应返回 200。需要撤回切换时，先恢复两端的配置备份，再重启或回滚对应版本。

Armorial 启用操作权限检查时，Cascade 的服务账号用 `ops.credentials.verify` 验证玩家登录，用 `ops.presence.key` 获取服务密钥。启用了 SDK 上传时，还需授予 `ops.sdk.write`。新建服务凭据使用 Armorial 的 `POST /internal/oauth/clients`。

游戏内 `/claim` 仅适用于 Armorial 允许无验证码注册的部署。要求验证码的部署中，玩家在配置的注册页面完成验证码，再回游戏使用 `/login`。

### 正式短码与官方大厅

`publication.base_url` 和 `publication.token` 指向已获授权、能够为原版客户端注册短码和发布大厅条目的服务。为每个发布房间配置 `publication.rooms[]` 的 `backend_id`、`room_code` 和 `code_port`。需要大厅条目时，再配置独立的 `lobby_port`。这些 TCP 端口必须各不相同，原版客户端使用 `public_game_host` 和相应端口进入 Cascade。

Avalon 上的 `cascadeExternalRoomAccess` 开启后，默认只发布短码。`cascadeRoomExternalAccess` 可按房间覆盖为 `disabled`、`code-only` 或 `code-and-lobby`。配置大厅模式时，缺少可用的大厅端口只影响大厅条目。Cascade 在发布服务确认绑定之后才显示短码。租约过期时，短码和大厅端口停止接收该房间的新连接。

首次上线时，用原版客户端在仅短码模式输入短码进房，并确认官方大厅没有该房间。切到大厅模式后，再分别点击大厅条目和输入短码，确认两条路径都经 Cascade 进入同一个预期房间。

### Arena RW 隔离验收与撤回

Arena Enhanced 不依赖正式短码或官方大厅。隔离验收须先由环境 owner 确认部署、域名、游戏端口和真实 Avalon 测试后端。保持正式短码和官方大厅发布关闭，不使用生产后端替代测试后端。

1. 给 Cascade 主游戏口及所有配置的跳转口使用同一公开 DNS 主机名。配置 `rw_arena.certificate` 为匹配该主机名、包含中间证书的公开 CA 证书链，私钥通过 `rw_arena.private_key` 指定。先设置 `rw_arena.enabled: true`、`rw_arena.publish_lobby: false`，用游戏随附 JVM 的原始信任库测试正确主机名成功、错误主机名失败。
2. 按两端示例配置填写 Arena Server 的 `rw.sources` 和 Cascade 的 `rw_arena`。对齐部署、默认后端、大厅 ID 和公开地址。管理入口使用受限 HTTPS。Arena 到 Cascade 使用 `rw_arena.resource` 和 `rw_arena.arena_client_id`，与 Arena 来源的 `resource`、`client_id` 分别一致，只授权 `rw_lobby_read`、`rw_binding_decide`。Cascade 到 Arena 使用独立的 `rw_arena.authorization_resource` 和 `rw_arena.authorization_client_id`，分别与 Arena 的 `rw.service_resource`、来源的 `cascade_client_id` 一致，只授权 `rw_challenge_register`、`rw_challenge_consume`、`rw_binding_submit`，并通过 `RWGIN_RW_ARENA_CLIENT_SECRET` 注入出站密钥。Cascade 的 `rw_arena.verifier_client_id` 是单独的 `ops.token.verify` 主体，通过 `RWGIN_RW_ARENA_VERIFIER_SECRET` 注入密钥。不要使用管理员令牌替代，也不要公开内部地址或凭据。
3. 在默认后端和拟开放 Enhanced 跳转的后端上，将 `backends[].rw_arena_native_server_uuid` 设为各自原生预注册响应中的实际值。Cascade 只向 Enhanced 客户端开放与默认后端值完全匹配的跳转，并在入房前核验后端发送的值。缺少默认后端值时，Enhanced 仍可初次入房，但不提供跨房跳转。保留各 Avalon 已有的 UUID。
4. 仅在确认隔离环境可用后启用 `rw_arena.publish_lobby`，并在测试桌面的 `~/.matchcorearena/config.json` 中将 `server_url` 指向隔离 Arena、设置 `rw_enhanced_enabled: true`。启用需在隔离环境的维护窗口重启对应进程。通过 Avalon roster 验证实际入房和返回，再确认 UUID 不同的房间不会出现在 Enhanced 房间列表且无法通过 Enhanced 跳转进入。

在支持以下信号的 Cascade 版本上，Linux 和 macOS 可在不重启游戏监听器、不触碰数据库的情况下撤回 Enhanced：

1. 在监督进程管理的配置中将 `rw_arena.publish_lobby` 和 `rw_arena.enabled` 都写为 `false`，防止意外重启后重新开启。此时不要重启。向 **Cascade 二进制的实际 PID** 发送 `kill -USR1 "$cascade_pid"`，看到 `lobby withdrawn` 后验证新的匿名目录快照已撤下条目，并验证旧快照也无法发起新的 Enhanced 入场。
2. 将测试桌面的 `rw_enhanced_enabled` 改回 `false`，禁止后续启动；排空前不要关闭已进入玩家的桌面进程、注销其账号，也不要移除 Arena 的私有来源配置或服务凭据。排空期间已授权的连接仍可经同一主机名转接主口和跳转口。等待 Enhanced 玩家主动退出；保持原版玩家在线以验证不受影响。
3. 发送 `kill -USR2 "$cascade_pid"`。若日志显示 `negotiation still enabled`，等待报告的 Enhanced 连接归零，再发一次。看到 `enhanced negotiation disabled` 后，确认同一 PID 下的游戏口拒绝 TLS，原版存量会话和新的普通连接仍可用。
4. 确认此前已确认的绑定仍存在，官方大厅发布仍关闭。记录脱敏时间、请求 ID 和结果；不要记录令牌、挑战或原生玩家标识。若以后获批重新启用，按正常维护流程恢复配置后重启；这两个信号仅用于撤回。

验收期间，可用 Arena 的 OPS 指标 `/api/metrics` 查看 `rw_directory_read_total`（`available`、`empty`、`unavailable`）和 `rw_directory_poll_total`（`fresh`、`stale`、`invalid`、`unavailable`）的增量。这是按结果汇总的进程内计数，不包含玩家或来源标识；如果 Cascade 已拒绝提供观测，轮询计入 `unavailable`，只有收到过期观测才计入 `stale`。Cascade 的 Enhanced 绑定日志只记录 `consent_required` 或 `refused` 等结果，不能作为 Avalon 入房成功的证据。

## 端口与暴露面

| 端口 | 用途 | 暴露 |
|---|---|---|
| 游戏口（默认 :5123） | RW 客户端连入 | **公网** |
| 跳转端口（各后端 `jump_port`） | `/goto` 重连落点，直通对应后端 | **公网**（每个需要被跳入的后端一个） |
| 发布端口（`code_port`、`lobby_port`） | 正式短码与大厅条目的房间入口 | **公网**（按房间和模式配置） |
| 管理 HTTP（默认 :8080） | `/healthz`、`/readyz`、`/api/*` | 仅回环（`deploy-manifest.yaml` 声明 `exposure: loopback`） |

防火墙只开放 Cascade 的游戏口、跳转端口及已配置的发布端口。Avalon 的游戏口和控制面仅向 Cascade 开放。

## 启动 / 停止 / 升级 / 回滚

- 生产形态：部署和回滚经 HA-Cupbearer（`POST /api/v1/deploy/run` 和 `/rollback`）。安装根为 `/www/wwwroot/casc`，二进制为 `cascade`。
- 独立运行：`./build/cascade`（读工作目录的 `config.yaml`）；停止 = SIGTERM。
- 升级：替换二进制即可，迁移随启动自动执行。数据库 schema 的回滚语义仓库未声明——回退旧二进制前先确认 schema 兼容性。

## 验证

```sh
curl -s http://127.0.0.1:8080/healthz
# 期望：{"status":"ok"}（进程与 HTTP 面活着）

curl -s http://127.0.0.1:8080/api/backends
# 期望：各后端 healthy、快照、房间归属冲突与解析出的传输方式（mtls/plain）

curl -s http://127.0.0.1:8080/api/rooms
# 期望：200，rooms 非空 = 边缘→后端控制面链路在干活

curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8080/readyz
# 判据是默认后端 Healthy（要求后端 /v1/health ready）。
# 后端为无 helper 形态时恒 503——形态边界，不是故障
```

## 故障对照

| 现象 | 原因 | 处理 |
|---|---|---|
| `/readyz` 503 | 判据为默认后端 Healthy（后端 `/v1/health` ready）；后端无 helper 形态不可能满足 | 形态边界：改用 `/api/rooms` 非空验证链路；接上 helper 后判据自然满足 |
| 房间已可见，客户端被 "No available backend" 踢回 | 健康要连续两次探测成功，房间快照一次成功即可见，存在启动窗口 | 门控等 `/api/backends` 全 healthy，不要只等房间出现 |
| 启动失败，提示传输冲突 | `tls_mode: plain` 与 `trust_mode: pinned` 冲突，或 control_url 协议与传输不匹配（mtls 须 https、plain 须 http） | 按后端实际信任档改 `trust_mode`/`tls_mode`/URL 协议 |
| `/goto` 被拒绝 | `public_game_host` 留空（整体关闭大厅跳转） | 配置公网可解析可达的 `public_game_host` |
| 跳转后客户端连不上 | 目标后端未声明 `jump_port`，或该端口未对公网开放 | 后端配 `jump_port`，防火墙放行 |
| 管理面错误码看不懂 | 错误信封 `{success,code,message,meta.request_id}`：`lower_snake` 码在 Armorial Contract `docs/api/error-codes.md` 登记；后端 `UPPER_SNAKE` 码原样透传 | 按码查契约 |
