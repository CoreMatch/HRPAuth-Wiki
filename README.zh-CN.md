<div align="center">
  <h1>Armorial Wiki</h1>
  <p><strong>部署与开发，不必四处翻找。</strong></p>
  <p><a href="./README.md">English</a></p>
</div>

Armorial Wiki 是面向 Armorial 服务部署者与开发者的中文在线文档主页。独立的部署者和开发者导航、本地搜索，以及覆盖广泛生态的内容，帮助不同读者找到相关资料。

## 为什么选择 Armorial Wiki

- **按角色开始。** 独立的 `/deploy/` 与 `/dev/` 导航，区分运维与开发指引。
- **本地查找答案。** 内置搜索帮助读者定位内容，无需离开文档站点。
- **看见完整生态。** 内容覆盖 Armorial 服务、客户端、代理及配套组件。
- **使用持续维护的参考。** 站点作为生态文档主页维护，而非静态归档。

## 进一步了解

- [文档主页](https://wiki.mcnb.dev/) — 进入在线 Wiki
- [部署者轨道](https://wiki.mcnb.dev/deploy/) — 部署与运维指引
- [开发者轨道](https://wiki.mcnb.dev/dev/) — 开发与集成指引

## 本地构建

```sh
npm --prefix .vitepress ci
npm --prefix .vitepress run build
```

用 `npm --prefix .vitepress run dev` 本地预览。静态产物在 `.vitepress/dist/`。本地文档可从[部署入口](deploy/index.md)或[开发入口](dev/index.md)开始阅读。

## 边界

Wiki 不保证内容完整、始终最新，也不构成对服务实际运行行为的最终权威。

## 许可证

[AGPL-3.0](https://github.com/CoreMatch/HRPAuth-Wiki/blob/main/LICENSE)
