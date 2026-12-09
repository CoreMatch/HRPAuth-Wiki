---
title: Armorial 部署者文档
description: Armorial 认证核心的运行前提、从零部署、配置项表、端口、启停升级、验证与故障对照。
order: 1
tags:
  - armorial
  - deployment
updatedAt: 2026-11-24
---

# Armorial — 部署

通用认证核心服务，Armorial 生态的 OAuth2 授权中心：账号、登录、多因素安全，并为生态内其他服务提供 OAuth2 授权。Yggdrasil 协议与皮肤/纹理能力不在本服务——2026-10-06 已拆分为 HRPAuth-Yggdrasil-API、HASkinLib、HASkinProxy。

## 运行前提

| 项 | 要求 |
|---|---|
| 构建 | Go 1.26+（`go.mod` 为 1.26.10） |
| MySQL | 必需（`deploy-manifest.yaml` 依赖声明 required）；迁移随启动自动执行（`mode: auto_on_startup`） |
| Redis | 必需（依赖声明 required） |
| SMTP | 必需（验证邮件发信） |
| 进程管理 | 面板管理（`manager: aapanel`，安装根 `/www/wwwroot/ha`，二进制 `Armorial`） |

清单声明的服务版本为 `1.3.0`。

## 从零部署

```bash
git clone https://github.com/CoreMatch/Armorial-Core.git
cd Armorial

# 首次运行：自动生成 config.yaml（只生成配置，不生成任何密钥或证书）
go run main.go

# 编辑 config.yaml 必改字段：database、redis、smtp、server.port、callback.url、frontend.url
go build -o Armorial      # 或 ./build.sh（= go build -o ./build/Armorial）
./Armorial
```

- `build/` 下保留六个平台的预编译产物：darwin / linux / windows × amd64 / arm64。
- 容器：镜像已发布到 Docker Hub——`limeight/ha-hrpauth`（`linux/amd64` + `linux/arm64` 多架构，tag `1.3.0-865274e` 并列 `latest`，生效引用钉 manifest list digest `sha256:c2bfab07b7e57dbf0d878a317029b3c789305529fc8feeced588d300dcef659a`）：

```sh
docker run -d --name hrpauth -p 2778:2778 \
  -e CONFIG_TEMPLATE=/etc/ha/config.yaml.tmpl -e RENDERED_CONFIG=/app/config.yaml \
  -v /path/to/config.yaml.tmpl:/etc/ha/config.yaml.tmpl:ro \
  limeight/ha-hrpauth@sha256:c2bfab07b7e57dbf0d878a317029b3c789305529fc8feeced588d300dcef659a
```

  镜像以非 root 用户运行同一二进制，暴露端口 2778；入口脚本（`docker-entrypoint.sh`）可在启动前用环境变量渲染配置模板（`CONFIG_TEMPLATE` / `RENDERED_CONFIG`）。仓库 Dockerfile 仍在，本地构建 `docker build -t hrpauth .` 也可行，但部署引用以已发布镜像为准。
## 服务客户端凭据

容器部署时，先启动支持配置 v16 的 Core，再签发专用凭据，最后启动依赖服务。使用更新后的镜像摘要，或叠加 Cupbearer 的本地构建配置。上文的旧镜像摘要不包含凭据管理 API。

在 HA-Cupbearer 仓库的 `deploy/` 目录执行。已有 `.env` 应保留，首次部署可从 `.env.example` 创建并填好数据库、Redis 和 Super Client 凭据。

```sh
docker compose up -d hrpauth
python3 provision-armorial-clients.py --env-file .env
docker compose up -d
```

Core 为 WinnerProxy、HASkinProxy、Yggdrasil API、HASkinLib、SDKHandler 和 MatchCoreArena 签发独立凭据。脚本会验证并复用已有专用凭据，补齐所需 scope。Compose 把专用凭据注入服务进程。裸金属部署可通过进程管理器注入同名环境变量。

已有部署可在旧服务切换前保留旧注册接口。完成迁移后设置 `oauth2.disable_legacy_client_registration: true` 并重启 Core，已有专用 secret 会继续有效，数据库中的明文会改为校验值。随后按能力逐项配置 `oauth2.enforced_ops_scopes`，每次先验证调用方已取得对应 scope。轮换时先部署新凭据，再停用旧凭据。具体 API 见 Armorial Business API。

## 配置项表

配置在 `config.yaml`，首启自动生成默认值；改动**重启生效**。配置带 `version` 字段，启动时按版本链迁移（`config/migrations.go`）：缺 version 字段直接报错；版本新于代码时告警且不改文件。代码和部署模板使用 `version: "16"`。升级会从 Core 配置删除旧的 OAuth 客户端种子，不复制含旧种子的配置备份。

| 段.键 | 默认/示例 | 作用 |
|---|---|---|
| `version` | "16" | 配置 schema 版本 |
| `server.port` | `:2778` | 监听地址 |
| `server.cors_origin` | "*" | CORS 来源 |
| `database.host` / `database.port` | — | MySQL 主机与端口（v12 起 host 只放主机名） |
| `database.db_name` / `database.user` / `database.password` | — | 数据库名与凭 |
| `database.charset` | utf8mb4 | 字符集 |
| `database.migrations_table` | `schema_migrations` | Armorial 记录数据库迁移的表名。已存在旧迁移记录的部署可使用独立表，例如 `armorial_core_schema_migrations`。切换前需验证现有表结构与当前基线兼容，并备份数据库。 |
| `database.retry_interval_sec` | 3 | 连接失败重试间隔 |
| `database.max_retries` | 5 | 单轮最大重试次数 |
| `database.next_round_delay_min` | 5 | 轮间等待分钟数（0 = 不再重试） |
| `redis.host` / `redis.port` / `redis.password` / `redis.db` | — | Redis 连接 |
| `redis.prefix` | hrpauth_ | 键前缀 |
| `verification_code.code_ttl` | 600 | 验证码有效期（秒） |
| `verification_code.storage_dir` | ./cache/verification_codes | 验证码存储目录 |
| `security.enable_captcha` | true | 验证码开关 |
| `security.captcha_ttl` | 300 | 验证码 TTL（秒） |
| `security.password_cost` | 10 | bcrypt cost |
| `security.rate_limit_max_attempts` / `rate_limit_window_sec` | 10 / 600 | 限流 |
| `smtp.host` / `smtp.port` / `smtp.username` / `smtp.password` | — | SMTP 发信；**port 必须是无引号数字**（带引号解析成 0，拨号变 "host:0" 直接失败） |
| `smtp.from_email` / `smtp.from_name` | — / Armorial | 发件人 |
| `callback.url` | — | 对外回调地址（必改） |
| `frontend.url` | — | 前端地址（必改；oauth2 回调由其派生） |
| `manage.token` | — | 管理接口凭据 |
| `oauth2.issuer` | — | 签发者（通常为对外地址） |
| `oauth2.access_token_ttl_sec` / `authorization_code_ttl_sec` / `refresh_token_ttl_sec` | 3600 / 300 / 2592000 | 令牌 TTL |
| `oauth2.public_client_id` / `public_redirect_uris` | — | 公共客户端 |
| `oauth2.super_client_id` / `super_client_secret` / `super_client_extra_scopes` | — / — / [] | 内置超级客户端 |
| `oauth2.disable_legacy_client_registration` | 新安装为 `true` | 关闭旧注册 API，并迁移已有专用 secret 的明文 |
| `oauth2.enforced_ops_scopes` | `[]` | 逐项开启运维 API 的 scope 校验 |

## 端口与暴露面

| 端口 | 用途 | 暴露 |
|---|---|---|
| 2778 | 服务主端口（用户/游戏面） | 公网（`deploy-manifest.yaml` 声明 `exposure: public`） |

## 启动 / 停止 / 升级 / 回滚

- 生产为面板管理（`manager: aapanel`）：启停升级按面板操作；编排器只读不碰。
- 非面板：直接运行二进制；停止 = SIGTERM。
- 升级：替换二进制重启；数据库迁移随启动自动执行（golang-migrate）。
- 回滚：在旧版二进制无法识别数据库中的新凭据时，需要恢复兼容版本的配置和数据库备份。

## 验证

```sh
curl -s http://127.0.0.1:2778/health
# 期望：200，{"status":"ok"}

# 冒烟（编排器同款）：客户端凭据换令牌
curl -s -X POST http://127.0.0.1:2778/oauth/token \
  -H 'Content-Type: application/json' \
  -d '{"grant_type":"client_credentials","client_id":"<id>","client_secret":"<secret>"}'
# 期望：200，响应含非空 access_token
```

## 故障对照

| 现象 | 原因 | 处理 |
|---|---|---|
| 数据库连不上时服务反复重试后长等 | 按 `retry_interval_sec`×`max_retries` 重试，失败后等 `next_round_delay_min` 分钟进入下一轮（0 = 不再重试） | 检查 MySQL 可达性与凭据 |
| 发信失败，日志拨号 "host:0" | `smtp.port` 写成了带引号的字符串，被解析成 0 | port 写成无引号数字 |
| 启动报缺 version 字段 | 配置文件没有 `version` | 按报错补 `version`（或恢复备份） |
| 配置版本新于二进制 | 用旧二进制跑了新配置 | 升级二进制；文件不会被改动（只告警） |
| 创建客户端返回 HTTP 409 | 该客户端或凭据 ID 已存在 | 注入已有专用凭据，或显式轮换 |
