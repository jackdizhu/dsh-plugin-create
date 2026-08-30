# dsh-plugin-create

> DeepSeek Harness（DSH）插件快速创建脚手架 · dsh plugin template

一个命令行工具（CLI），从内置模板一键生成符合 DSH 加载契约的宿主端（host）/ 客户端（client）插件工程，规避 DSH 插件开发中最常见的几类加载失败问题。

---

## 一、为什么要做这个项目

在开发 DSH 插件（尤其是「宿主端 + 浏览器端」双半区插件）时，我们反复踩到同一批坑：插件在 `cordis.yml` 里注册了却启动失败、客户端插件在浏览器里加载不出来、Windows 下路径一写就报错……这些问题根因都藏在 DSH 的加载器契约里，官方文档又比较零散，几乎每个新手都会被卡住。

这些坑最初记录在 [`dsh-session-tag-manage/issues`](https://github.com/jackdizhu/dsh-session-tag-manage/tree/session-tag-manage-base/issues)（共 4 个缺陷，均已解决）。`dsh-plugin-create` 就是把这些「踩坑经验」固化成一套**开箱即用、且默认就正确**的工程模板 —— 让开发者 `dsh-plugin-create my-plugin` 之后直接就能跑，而不是先把 4 个 bug 再踩一遍。

---

## 二、它解决的问题（与 bug 记录对照）

下表把每个已记录的缺陷映射到本脚手架的对应修复点：

| # | 已记录缺陷 | 现象 | 本项目如何规避 |
|---|---|---|---|
| 001 | 客户端插件经 `cordis.yml --patch` 加载时等待 `slots` 服务超时 | `cordis.yml` 同时挂宿主端+客户端，客户端在 Node 宿主上下文加载，但 `slots` 服务仅在浏览器可用，导致 `1 entry did not activate` | 模板严格分离两半区：`dsh-root/cordis.yml` **只**用 `--patch` 注册宿主端；客户端通过 `dsh-client/cordis.patch.yml` 以**包名**挂载为 loader 条目，并配 `src/host.ts` 空 Node 半区，使条目在宿主侧无依赖 `slots` 也能激活 |
| 002 | Windows 绝对路径 `C:/...` 不兼容 ESM 加载器 | `ERR_UNSUPPORTED_ESM_URL_SCHEME: Received protocol 'c:'` | 所有模板的 `cordis.yml` / `cordis.patch.yml` **统一使用包名**（如 `my-plugin-host`），而非 `file://` 源码路径，从根本上绕开 Windows 路径格式问题 |
| 003 | 客户端插件在 DSH profile 的 `node_modules` 中找不到 | 直接 `dsh web`（不带 `--patch`）时找不到包 | `scripts/auto-register.js` 自动执行 `dsh plugin --profile web add` 把 host 与 client 两个包安装进 web profile |
| 004 | host / client 在 web profile 未正确加载（路由 404、客户端缺失 `__DSH_BOOT__`） | `webServer.register` 误用 Express 签名导致路由永不匹配；客户端包协议不满足（`dsh.client` 应为对象、缺 `exports["./client"]`、构建产物未自注册） | 模板内置**全套正确契约**：`webServer.register({ kind, path, handler })` 正确签名（含修正的类型桩）；`package.json` 的 `main: ./dist/host.js` + `exports` 三字段 + `dsh.client: { platform: "web" }`；`tsdown.config.ts` 三入口分别构建；`wrap-client-bundle.mjs` 把浏览器 bundle 包装成 `window.__ModuleLoader__.load({ id, factory })` 自注册；`cordis.patch.yml` + `auto-register.js` 确保挂载 loader 条目 |

> 参考缺陷报告：`001-client-plugin-loading-error` / `002-windows-path-format-error` / `003-client-package-not-found` / `004-plugin-loading-failure-in-web-profile`。

---

## 三、模板结构

脚手架提供三类可组合模板，最终生成一个 pnpm 多包（monorepo）工程：

```
<your-plugin>/
├── packages/
│   ├── dsh-host/        # 宿主端插件（Node.js，server 侧）
│   └── dsh-client/      # 客户端插件（浏览器侧，双半区）
├── scripts/
│   ├── auto-register.js       # 自动安装+挂载到 web profile（修复 003 / 004）
│   └── wrap-client-bundle.mjs # 浏览器 bundle 自注册包装（修复 004）
├── types/deepseek-ai.d.ts     # 修正的 webServer.register 类型桩（修复 004）
├── cordis.yml                 # 本地开发补丁（仅宿主端，--patch 用，修复 001/002）
├── tsdown.config.ts           # 三入口构建配置（修复 004）
├── pnpm-workspace.yaml
└── README.md
```

- **host 模板**：Cordis 插件骨架，提供正确的 `ctx.webServer.register({ kind, path, handler })` 用法与 logger。
- **client 模板**：双半区结构 —— `src/host.ts`（空的 Node 半区，仅用于宿主侧挂载） + `src/index.ts`（浏览器侧逻辑，构建为 CJS 后由 `wrap-client-bundle` 包装成自注册 bundle）。
- **root 模板**：把 host/client 组装成一个可开发的工程，含 `auto-register` 脚本一键完成安装与挂载。

---

## 四、快速开始

```bash
# 交互式创建（推荐，会提示输入名称/描述/模式）
npx dsh-plugin-create

# 或一步到位
npx dsh-plugin-create my-session-tag -d "会话标签管理插件" -a "your-name" -m both

# 使用本地内置模板（无需联网下载）
npx dsh-plugin-create my-plugin --local

# 创建完成后
cd my-session-tag
pnpm install
pnpm build
node scripts/auto-register.js   # 安装并挂载到 web profile（修复 003/004）
dsh web                         # 启动，注意安装后需重启
```

### CLI 选项

| 选项 | 说明 |
|---|---|
| `[name]` | 插件名（npm 包名，如 `my-plugin`） |
| `-m, --mode` | `host` \| `client` \| `both`（默认 `both`） |
| `-d, --description` | 插件描述 |
| `-a, --author` | 作者 |
| `-t, --template` | 自定义在线模板（`owner/repo#branch` 或 URL） |
| `--local` | 使用内置本地模板，不联网下载 |
| `--no-ssl-verify` | 跳过 SSL 校验（企业代理环境） |
| `--install` / `--no-install` | 生成后是否自动安装依赖 |

---

## 五、关键约定（避免再次踩坑）

1. **`cordis.yml` 仅供宿主端插件**（`--patch` 加载的 loader 条目运行在 Node 宿主上下文）。客户端插件的浏览器逻辑由 `dsh.client` 协议 + `exports["./client"]` 交付，不能塞进 `cordis.yml`。（修复 001）
2. **loader 条目按包名解析**。需要本地源码加载时，Windows 下必须使用 `file:///` URL 格式（`C:/...` 会被 ESM 解析为非法协议 `c:`）。模板默认一律用包名规避此问题。（修复 002）
3. **客户端插件必须安装进 profile** 并写入 `cordis.patch.yml` loader 条目，仅作为 `dependencies` 不会进入 `dsh-client-modules` 扫描。（修复 003 / 004）
4. **客户端包协议四件套缺一不可**：`main` 指向 Node 半区（如 `./dist/host.js`）、`exports` 含 `./client` 与 `./package.json`、`dsh.client` 为对象 `{ platform: "web" }`、浏览器 bundle 以 `window.__ModuleLoader__.load({ id, factory })` 自注册。（修复 004）

---

## 六、许可证

[MIT](./LICENSE)
