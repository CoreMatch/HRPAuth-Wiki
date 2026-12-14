# Vicar

Vicar 在 QQ 群、Telegram 群和 Discord 文字频道里提供 Armorial 账号绑定、Minecraft 皮肤 GIF 和群服互喊。现有 `/mc status`、`/ha status` 照常使用。群服互喊默认关闭。

## 玩家指令

在 QQ 群里发送 `/vicar` 或只 @ Vicar，即可打开本群的面板，直接看到已配置的 MC 和 HA 服务状态。`/vicar 帮助` 和 `/菜单` 也可打开面板。绑定和皮肤指令可一键发送。确认绑定、喊话和私聊会先填入指令，补齐参数后发送。QQ 拒绝按钮卡片时，Vicar 会用纯文字回复服务状态和可用操作。

手动发指令时，可以发送斜杠指令（例如 `/vicar 皮肤`、`/mc status`），也可以 @ Vicar 并输入指令（例如 `皮肤`、`mc status`）。群里直接发送斜杠指令需要开启 QQ 全量群消息接收。

| 在哪里输入 | 指令 | 用途 |
| --- | --- | --- |
| QQ 群 | `/vicar` 或只 @ Vicar | 查看本群服务状态、可用指令和网页面板 |
| QQ 群 | `/mc status`、`/ha status` | 查看本群已配置的 Minecraft 或 HA 服务状态 |
| QQ 群 | `/vicar 绑定` | 获取绑定链接，打开链接登录 Armorial，生成 8 位数字口令 |
| QQ 群 | @ Vicar 并输入 8 位口令，或 `/vicar 确认 口令` | 用发起绑定的 QQ 在原群提交口令，完成绑定 |
| Vicar 网页面板 | 登录 Armorial，选择「解除 QQ 绑定」 | 解除当前 Armorial 账号的 QQ 绑定 |
| QQ 群 | `/vicar 皮肤` | 查看绑定角色从正面开始循环旋转的 GIF，也可打开回复里的预览链接 |
| QQ 群 | `/vicar 喊话 内容` | 已开启互喊时，向 Minecraft 公开喊话 |
| QQ 群 | `/vicar 私聊 玩家名` | 已开启互喊时，用已绑定的 Armorial 账号打开链接，在网页输入悄悄话正文 |
| Minecraft | `/vicar qq 内容` | 已开启互喊时，向对应 QQ 群公开喊话 |

原有 `/bb` 指令仍可使用。Vicar 也接受英文指令，例如 `/vicar help`、`/vicar bind` 和 `/vicar skin`。

同一个 QQ 机器人下，QQ 与 Armorial 账号一对一绑定。绑定口令只可使用一次，截止时间以网页显示为准。有效期从 Vicar 发出绑定链接时起算，最长 10 分钟。配置 `accounts.profileLookup` 后，预览每次查询 Armorial 当前的默认 Minecraft 角色。其他部署继续预览绑定时所选角色的最新皮肤。私聊链接有效期为 5 分钟，GIF 链接有效期为 10 分钟。皮肤 GIF 链接可以转发，打开链接无需登录。

登录 Armorial 后可通过网页导航栏切换账号语言。启用了账号查询的 Vicar 会用所绑定账号的语言回复，偏好变更最多缓存 30 秒。未绑定、账号未设置语言或查询失败时，使用群默认语言。支持 `zh-CN` 和 `en`，缺省为 `zh-CN`。

## Telegram 和 Discord

三个平台各运行一个桥，复用同一套 MC、HA 状态服务及 Armorial 网页面板。每个平台独立绑定，网页解绑时先选择平台。新平台的群聊指令与上表相同。绑定和皮肤按钮直接执行，带参数的指令在菜单中显示用法。启用 `portalChat.destinations` 后，@ 机器人并输入问题即可提问。引用机器人的回复并再次 @ 它可以继续追问。配置前请确认群成员了解这些问题会发往指定的 Portal Chat 服务。

| 项目 | 本机示例端口 | 机器人令牌变量 | 群或频道 ID 变量 |
| --- | --- | --- | --- |
| [Vicar-Telegram](https://github.com/CoreMatch/Vicar-Telegram) | 2805 | `TELEGRAM_BOT_TOKEN` | `TELEGRAM_CHAT_ID`，保留负号 |
| [Vicar-Discord](https://github.com/CoreMatch/Vicar-Discord) | 2806 | `DISCORD_BOT_TOKEN` | `DISCORD_CHANNEL_ID`，使用文字频道 ID |

1. Telegram 使用 [getUpdates 长轮询](https://core.telegram.org/bots/api#getupdates)。同一机器人只运行一个轮询进程，先停用已有 webhook。要接收完整群聊指令和普通 @ 消息，请在 BotFather 关闭 [Group Privacy](https://core.telegram.org/bots/features#privacy-mode) 后重新拉机器人入群。授予发送消息和动画的权限。也可使用 `/mc@机器人用户名 status` 指定机器人。
2. Discord 在开发者后台开启 [Message Content Intent](https://docs.discord.com/developers/events/gateway#message-content-intent)，邀请机器人到服务器，给目标频道授予查看频道、发送消息、读取消息历史和附加文件权限。直接输入文本命令或 @ 机器人。私信不触发指令。
3. 在两个仓库分别复制 `config/vicar.example.json` 为 `config/vicar.local.json`，填写服务地址，按配置中的变量名注入令牌和 ID。每个桥单独使用 SQLite 文件。为每个服务和方向分别生成至少 32 字符的独立随机凭据。按照下文部署 WebUI 和代理。现有一键发布脚本只管理 QQ、MC 和 HA，新增的桥需分别启动并由进程管理器托管。
4. 沿用原有 MC 和 HA 配置的主桥字段。在 MC 的 JSON 根对象添加下列字段，在 HA 配置添加同样的字段并将变量名里的 `_MC_` 换成 `_HA_`。各变量的值与对应桥一致。跨主机时改用 HTTPS。

   ```json
   {
     "additionalBridges": [
       {
         "bridgeURL": "http://127.0.0.1:2805",
         "destination": "community",
         "commandTokenEnv": "TELEGRAM_MC_COMMAND_TOKEN",
         "producerTokenEnv": "TELEGRAM_MC_PRODUCER_TOKEN"
       },
       {
         "bridgeURL": "http://127.0.0.1:2806",
         "destination": "community",
         "commandTokenEnv": "DISCORD_MC_COMMAND_TOKEN",
         "producerTokenEnv": "DISCORD_MC_PRODUCER_TOKEN"
       }
     ]
   }
   ```

5. 更新 MC 和 HA 后，分别在对应仓库执行 `go build -o vicar-telegram ./cmd/vicar-telegram`、`go build -o vicar-discord ./cmd/vicar-discord`。用 `./vicar-telegram config/vicar.local.json` 和 `./vicar-discord config/vicar.local.json` 启动。检查各桥的本机 `/readyz`，在目标群和频道验证 `/vicar`、`/mc status` 和 `/ha status`。用测试环境的状态变化验证各平台收到通知。
6. 开启互喊时，更新 Velocity 插件并在 `chat.properties` 设置 `enabled=true` 和 `platforms=qq,telegram,discord`。保留 QQ 旧字段，按[默认配置](https://github.com/CoreMatch/Vicar-MC/blob/main/src/main/resources/chat.properties)补齐 `telegram.` 和 `discord.` 开头的字段。在相应桥的群配置中设置 `chat.enabled=true`，分别与插件共享 `TELEGRAM_MC_CHAT_TOKEN`、`DISCORD_MC_CHAT_TOKEN`。玩家用 `/vicar telegram 内容` 或 `/vicar discord 内容` 指定单个目标。未设置 `platforms` 时只连接 QQ。

## 群共享问答候选版

以下配置对应通过本地验收的候选代码。部署前先核对 QQ、Telegram 和 Discord 构建使用的 Vicar 与 Vicar-Armorial 模块版本。

- 将桥的 `portalChat.url` 指向门户的 `/api/chat`，并在 `portalChat.destinations` 列出允许使用问答的群别名。跨主机连接使用 HTTPS 并验证服务证书。
- 每个平台实例保留独立的 SQLite 文件，并通过 `portalChat.redisURLEnv` 指定保存 Redis 地址的环境变量。Redis 需要启用持久化并限制访问。引用和原始问答在该话题最后一次送达回复的 24 小时后到期。
- 若要保留后台摘要，将门户的 `PORTAL_SUMMARY_TOKEN` 和桥上 `portalChat.summaryTokenEnv` 指向的变量设置为同一个专用密钥。迁移期间可先从桥配置省略摘要变量，保留最近对话的上下文。请向群成员说明发往门户的问答内容以及摘要的保留行为。
- 普通 @ 沿用群主话题。`新话题 <问题>` 开新分支。引用 Vicar 最新回复可继续对应话题，引用更早的回复可从那一轮另开分支。只有一个正在参与的话题时，也可用 `接着问：<问题>`。用 `称呼 <名字>` 和 `清除称呼` 管理本群称呼。
- `portalChat.shadowTopicRouting` 默认关闭。开启后，桥只记录分类候选和现有路由的汇总差异，群内回复继续使用已验收的规则。

## 部署账号绑定和皮肤预览

### 现有生产环境一键发布

在 SP 工作区的 [Vicar](https://github.com/CoreMatch/Vicar) 仓库运行以下命令。发布从 [Vicar-QQ](https://github.com/CoreMatch/Vicar-QQ)、[Vicar-MC](https://github.com/CoreMatch/Vicar-MC)、[Vicar-Armorial](https://github.com/CoreMatch/Vicar-Armorial) 和 Armorial Core 取 `main`，从 Armorial WebUI 取 `104`。Linux amd64 构建机需要通过 SSH 访问宝塔主机，并配有 Git、Go、C 编译器、tar 和 SSH 客户端。

```sh
./scripts/deploy-production.sh --check
./scripts/deploy-production.sh --apply-vicar
```

`--check` 检查 Vicar 进程、aaPanel 项目和 SQLite 配置。`--apply-vicar` 构建并切换三个 Go 服务，适用于现有 WebUI SDK 内容相同的发布。需要同时更新 Armorial Core、SDK 或 WebUI 时运行 `--apply`。首次迁移先备份 SQLite 和旧 aaPanel 项目，再按 HA、MC、QQ Bridge 的顺序切换。新服务注册在 aaPanel 的 Go 项目下，名称分别为 `vicar_go_ha`、`vicar_go_mc` 和 `vicar_go_bridge`。三个项目均以 `botbridge` 运行，使用 `/etc/vicar` 的配置、凭据和 SQLite。QQ、MC、HA 的默认端口分别为 2802、2803、2804。全部就绪后移除旧 Node 项目。

SSH 默认为 `root@www.lan`，可用 `VICAR_DEPLOY_SSH` 切换目标或 SSH 别名。脚本会在构建前连接并执行预检，交互终端可以输入 SSH 密码。非交互 CI 可使用 SSH 密钥，也可通过环境变量 `SSHPASS` 让 `sshpass` 登录。切换失败时，脚本尝试通过 aaPanel 恢复已切换的角色，已执行的数据库迁移保留。可在 aaPanel 的 Go 项目页启停服务、查看运行状态和日志。服务器上的运行日志位于 `/www/wwwlogs/go/vicar_go_*.log`。SQLite、旧项目配置和版本记录保存在 `/www/wwwroot/vicar/deploy-backups/`。

### 初次部署

1. 先添加下方的反向代理路由。分别在 Vicar-QQ、Vicar-MC 和 Vicar-Armorial 构建 `./cmd/vicar-qq`、`./cmd/vicar-mc` 和 `./cmd/vicar-ha`，用各角色的 JSON 配置启动对应二进制。升级时先停止持有数据库的旧进程，再启动对应 Go 进程。继续使用现有 SQLite 文件和 `source` 值。
2. 保留现有 QQ app 和测试群配置。参考 `config/vicar.example.json`，添加 `accounts`，将 `panelURL` 填为 Armorial 站点的 HTTPS `/vicar` 路径。`armorialURL` 指向 Armorial Core，`yggdrasilURL` 指向 HRPAuth-Yggdrasil-API。两项都填写服务基址，例如分别填 `http://127.0.0.1:2778` 和 `http://127.0.0.1:2770`。未添加 `accounts` 时，现有状态指令仍可运行。
3. 在 Vicar-Armorial 根目录运行 `tar -czf vicar-sdk.tar.gz manifest.json src`。将带 `ops.sdk.write` 的 Armorial 服务令牌注入 `ARMORIAL_SDK_TOKEN`，使用 `go run ./cmd/vicar-sdk-upload https://armorial.example.com vicar-sdk.tar.gz` 上传 SDK，URL 填 Armorial Core 基址。更新已上传的包时，先构建新版归档，再用 Armorial 的 SDK 管理接口删除旧的 `vicar` 包并重新上传。
4. SDK 上传后，再更新 HA-WebUI-SDKHandler 使用的 Armorial WebUI 模板。等待聚合构建成功并发布。站点上的 `/vicar` 和 `/botbridge` 走 WebUI 的 SPA 路由，SDK 会将旧面板链接跳到 `/vicar` 并保留票据。跨主机的后端连接使用 HTTPS。
5. 在已有测试群发 `/vicar 帮助`，完成一次绑定并检查 `/vicar 皮肤`。QQ 的图片文档列出 PNG 和 JPG。若客户端不播放 GIF，打开同条回复的短期链接即可播放。

Armorial 与 Vicar 同机时，可使用以下 Nginx 路由。旧 API 路径在升级期间也直接转发，以兼容旧 WebUI 和已发出的 GIF 链接。

```nginx
location ~ '^/(?:vicar|botbridge)/v1/(?:bindings/(?:claim|me)|chat/whispers|skin-previews/[A-Za-z0-9_-]{32}\.gif)$' {
    rewrite ^/(?:vicar|botbridge)(/.*)$ $1 break;
    proxy_pass http://127.0.0.1:2802;
}
location ~ '^/(?:vicar|botbridge)/telegram/v1/(?:bindings/(?:claim|me)|chat/whispers|skin-previews/[A-Za-z0-9_-]{32}\.gif)$' {
    rewrite ^/(?:vicar|botbridge)/telegram(/.*)$ $1 break;
    proxy_pass http://127.0.0.1:2805;
}
location ~ '^/(?:vicar|botbridge)/discord/v1/(?:bindings/(?:claim|me)|chat/whispers|skin-previews/[A-Za-z0-9_-]{32}\.gif)$' {
    rewrite ^/(?:vicar|botbridge)/discord(/.*)$ $1 break;
    proxy_pass http://127.0.0.1:2806;
}
```

Apache 可在 HTTPS 虚拟主机内使用同一组路径。

```apache
ProxyPassMatch "^/(?:vicar|botbridge)/(v1/(?:bindings/(?:claim|me)|chat/whispers|skin-previews/[A-Za-z0-9_-]{32}\.gif))$" "http://127.0.0.1:2802/$1" retry=0 timeout=12
ProxyPassMatch "^/(?:vicar|botbridge)/telegram/(v1/(?:bindings/(?:claim|me)|chat/whispers|skin-previews/[A-Za-z0-9_-]{32}\.gif))$" "http://127.0.0.1:2805/$1" retry=0 timeout=12
ProxyPassMatch "^/(?:vicar|botbridge)/discord/(v1/(?:bindings/(?:claim|me)|chat/whispers|skin-previews/[A-Za-z0-9_-]{32}\.gif))$" "http://127.0.0.1:2806/$1" retry=0 timeout=12
```

SQLite 保存账号绑定、短期会话、GIF 分享和待投递消息。保留并备份数据库文件。可选在 `accounts.redisURLEnv` 填写配置 Redis URL 的环境变量名，例如 `VICAR_REDIS_URL`。Redis 只缓存渲染结果，服务失联时仍可渲染。Vicar 不保存 Armorial 登录令牌。

升级双语支持时，先更新 Armorial Core 并应用账号语言迁移，再更新 WebUI。给 `accounts.profileLookup` 配置拥有 `ops.users.read` 的 OAuth2 服务客户端。MC 和 HA 状态服务应先于 QQ Bridge 升级，以便接收英文状态请求。Bridge 的 `groups.<群别名>.locale` 决定回复的回退语言，MC 和 HA 状态服务在配置的 `destination` 群主动发通知时使用各自配置的 `locale`。这几个位置应填写同一个群的默认语言。

## 为测试群开启互喊

1. 从 Vicar-MC 根目录执行 `mvn package`，将 `target/vicar-velocity-1.0.0.jar` 放到 Velocity 3.4 的 `plugins/`。升级时先移走旧的 `botbridge-velocity-1.0.0.jar`。Vicar 首次启动时会把已有的 `plugins/botbridge/chat.properties` 复制到 `plugins/vicar/chat.properties`，新安装则生成默认配置。
2. 设置 Velocity 配置里的 `enabled=true`、目标群别名 `destination=community`、`bridge-url` 和 `token-env=MC_CHAT_TOKEN`。可在 `servers` 填写逗号分隔的 Velocity 后端名来限定收发范围。留空表示当前代理的所有后端。一组只配置一个轮询插件实例。
3. 在 Vicar 同一个群上配置 `"chat": {"enabled": true, "tokenEnv": "MC_CHAT_TOKEN"}`，给两个进程注入同一独立凭据，再重启。其他群的启用状态由各自配置决定。现有 `/v1/messages`、`/v1/commands` 和以群别名区分的插件接口走私有网络。
4. 用测试玩家验证群喊话、网页悄悄话和服内 `/vicar qq`。普通群聊和服内聊天不会被转发。关闭互喊时，将群配置和 Velocity 的 `enabled` 改回 `false` 后重启。

群服消息入队后有 15 秒投递窗口，状态通知优先。发到 QQ 的主动消息与状态通知共用每群每分钟两次的尝试上限，并受 QQ 平台权限与配额限制。悄悄话投递时，目标玩家须仍在已接入的服务器上。
