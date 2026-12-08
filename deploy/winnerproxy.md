---
title: WinnerProxy 部署者文档
description: WinnerProxy 加入代理的运行前提、从零部署、配置项表、端口、验证与故障对照。
order: 1
tags:
  - winnerproxy
  - deployment
updatedAt: 2026-11-24
---

# WinnerProxy — 部署

Armorial Contract 的代理服务组件：Mojang 玩家的加入代理，按账号来源分发请求，保留稳定 UUID。

> **1.3.0 转折点**：这是最后一个将“server owner 自行搭建 HA”作为默认路径的版本。后续版本拟将维护者运营的公共 HA 作为一等接入选项，重点改善非站长 server owner 的接入体验；此处仅表达设计意图，不代表弃用自建、承诺改变默认策略或给出时间表。

## 运行前提

| 项 | 要求 |
|---|---|
| 构建 | Go（`go.mod` 1.26.10） |
| 依赖服务 | 必需：Armorial（启动期凭据换取/校验）与 HRPAuth-Yggdrasil-API（上游转发）——`deploy-manifest.yaml` 均声明 required |
| 数据库 / Redis | 无（内存缓存） |
| 进程管理 | 面板管理（`manager: aapanel`，安装根 `/www/wwwroot/wp`，二进制 `winnerproxy`） |

清单声明的服务版本为 `1.3.0`。

## 从零部署

```bash
go run .              # 首次启动在工作目录自动生成 config.yml，默认监听 :2777
# 编辑 config.yml：hrpauth.url、凭据、upstreams.hrpauth.url
go build -o build/winnerproxy .   # 构建命令仓库未单独声明，产物路径按清单 artifact local_path
./build/winnerproxy
```

容器：镜像已发布到 Docker Hub——`limeight/ha-winnerproxy`（`linux/amd64` + `linux/arm64` 多架构，tag `1.3.0-f401abe` 并列 `latest`，生效引用钉 manifest list digest `sha256:1ec004a4f53561f120a26ab42810c7c00f35842633adcf7bbb4e6b1b82a6dd06`）。仓库提供 `Dockerfile` 与 `docker-entrypoint.sh`，本地构建也可行，部署引用以已发布镜像为准。

## 配置项表

配置在工作目录 `config.yml`（首启自动生成；模板版本 2）。部署模板键值：

| 键 | 默认 | 作用 |
|---|---|---|
| `version` | "2" | 配置模板版本 |
| `server.addr` | ":2777" | 监听地址 |
| `server.public_url` | — | 对外地址 |
| `server.read_timeout_sec` / `write_timeout_sec` | 15 / 15 | 读写超时 |
| `log.level` / `log.format` | info / text | 日志 |
| `cache.size` | 104857600 | 内存缓存大小（字节，约 100MB） |
| `cache.ttl_sec` | 300 | 缓存 TTL |
| `hrpauth.url` | — | Armorial 地址（凭据换取/校验） |
| `hrpauth.client_id` / `client_secret` | — | 启动时验证专用凭据。若填的是 Super 凭据，则用它向 Core 为本服务申请带所需 scope 的专用凭据 |
| `hrpauth.presence.enabled` / `name` / `ttl_seconds` | true / WinnerProxy / 0 | presence 自报（0 = 永不过期） |
| `hrpauth.sdk.enabled` | true | SDK 集成 |
| `upstreams.official.url` | https://api.minecraftservices.com | Mojang 官方上游 |
| `upstreams.official.timeout_sec` / `enabled` | 10 / true | 官方上游超时与开关 |
| `upstreams.hrpauth.url` | — | HRPAuth-Yggdrasil-API 上游地址 |
| `upstreams.hrpauth.client_id` / `client_secret` / `timeout_sec` / `enabled` | 与 hrpauth 段同一对变量 / 10 / true | Yggdrasil 上游 |
| `site.name` / `site.version` | WinnerProxy / "1.3.0" | 站点自报（version 带引号防 YAML 解析坑） |

配置重启生效。容器部署使用 `WINNERPROXY_CLIENT_ID` 和 `WINNERPROXY_CLIENT_SECRET` 注入专用凭据。首次从本地 YAML 换领时，可以写回可写配置。

## 端口与暴露面

| 端口 | 用途 | 暴露 |
|---|---|---|
| 2777 | 服务端口（游戏面） | 公网（`deploy-manifest.yaml` 声明 `exposure: public`） |

## 启动 / 停止 / 升级 / 回滚

- 生产为面板管理（`manager: aapanel`）：启停升级按面板操作；编排器只读。
- 非面板：直接运行二进制；停止 = SIGTERM。
- 无数据库、无迁移（`migration.mode: none`）、无数据目录；升级 = 替换二进制重启，回滚 = 换回旧二进制。

## 验证

```sh
curl -s http://127.0.0.1:2777/health
# 期望：200

curl -s -o /dev/null -w "%{http_code}\n" \
  "http://127.0.0.1:2777/sessionserver/session/minecraft/hasJoined?username=ha_smoke_probe_zz9999&server=ha-smoke"
# 期望：204（编排器冒烟同款：探针用户无会话）
```

## 故障对照

| 现象 | 原因 | 处理 |
|---|---|---|
| Mojang 玩家验证不走官方上游 | `upstreams.official.enabled` 关闭 | 按部署形态决定开关；Mojang upstream 仅在 hasJoined 阶段使用 |
| 换领时收到 HTTP 409 | 该客户端已存在 | 注入已有专用凭据，或显式轮换 |
| 上游转发失败 | `upstreams.hrpauth` 不可达 | 检查 HRPAuth-Yggdrasil-API 健康 |
