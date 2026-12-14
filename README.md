<div align="center">
  <h1>Armorial Wiki</h1>
  <p><strong>Deployment and development, without the scavenger hunt.</strong></p>
  <p><a href="./README.zh-CN.md">简体中文</a></p>
</div>

Armorial Wiki is the live Chinese documentation home for people deploying and developing Armorial services. Separate deployer and developer tracks, local search, and broad ecosystem coverage help each audience find relevant material.

## Why Armorial Wiki

- **Start with your role.** Dedicated `/deploy/` and `/dev/` navigation keep operational and development guidance distinct.
- **Find answers locally.** Built-in search helps readers locate material without leaving the documentation.
- **See the wider ecosystem.** Coverage extends across Armorial services, clients, proxies, and supporting components.
- **Use a living reference.** The site is maintained as the ecosystem’s documentation home rather than a static archive.

## Learn more

- [Documentation home](https://wiki.mcnb.dev/) — start with the live wiki
- [Deployer track](https://wiki.mcnb.dev/deploy/) — deployment and operations guidance
- [Developer track](https://wiki.mcnb.dev/dev/) — development and integration guidance

## Build the wiki locally

```sh
npm --prefix .vitepress ci
npm --prefix .vitepress run build
```

Run `npm --prefix .vitepress run dev` for an editable preview. The static site is written to `.vitepress/dist/`. Local navigation starts from [Deploy](deploy/index.md) and [Develop](dev/index.md).

## Boundary

The wiki is not guaranteed to be complete, always current, or authoritative over running service behavior.

## License

[AGPL-3.0](https://github.com/CoreMatch/HRPAuth-Wiki/blob/main/LICENSE)
