# dsh-plugin-create

[![homepage](https://img.shields.io/badge/homepage-github-181717?logo=github&style=flat)](https://github.com/jackdizhu/dsh-plugin-create)

Scaffold a new [DeepSeek Harness (DSH)](https://github.com) plugin from templates, right from your terminal.

## Quick start

```bash
npx dsh-plugin-create my-awesome-plugin
```

This interactively asks for description, author, mode, and whether to install dependencies, then generates a ready-to-build plugin project.

## Options

| Option | Alias | Description | Default |
| --- | --- | --- | --- |
| `<name>` | | Plugin name (npm package name) | _prompt_ |
| `--description` | `-d` | Plugin description | `""` |
| `--author` | `-a` | Plugin author | `""` |
| `--mode` | `-m` | Plugin mode: `host` \| `client` \| `both` | `both` |
| `--template` | `-t` | Custom online template (`owner/repo#branch` or URL) | default template |
| `--output` | `-o` | Output directory | plugin name |
| `--local` | | Use the bundled local template instead of downloading | `false` |
| `--no-ssl-verify` | | Skip SSL certificate verification (corporate proxies) | `false` |
| `--install` / `--no-install` | | Auto-run package-manager install after generation | _prompt_ |

## Modes

- **both** — monorepo with host + client packages (recommended)
- **host** — server-side plugin only
- **client** — browser-side plugin only

## Examples

```bash
# Interactive
npx dsh-plugin-create

# Non-interactive
npx dsh-plugin-create my-plugin -m both -a "Jane Doe" -d "My DSH plugin"

# Use a custom online template
npx dsh-plugin-create my-plugin -t owner/repo#main

# Use the bundled local template (no network)
npx dsh-plugin-create my-plugin --local
```

## Auto-register scripts

The generated project ships ready-to-run scripts under `scripts/` (see
[templates/dsh-root/scripts](templates/dsh-root/scripts))
to install, build and register the plugin into the DSH `web` profile in one shot.

| Script | Purpose |
| --- | --- |
| `scripts/auto-register.js` | Cross-platform master script: `pnpm install` → `pnpm build` → register host + client plugins → idempotently patch the client entry into `~/.dsh/profiles/web/cordis.patch.yml` |
| `scripts/auto-register.cmd` | Windows launcher (delegates to `auto-register.js`) |
| `scripts/auto-register.sh` | Unix/macOS launcher (delegates to `auto-register.js`) |
| `scripts/wrap-client-bundle.mjs` | Wraps the built client bundle into DSH's self-registering `window.__ModuleLoader__.load(...)` format |

Run it from the generated project root:

```bash
# Windows
scripts\auto-register.cmd

# Unix / macOS
./scripts/auto-register.sh

# Any platform (Node.js >= 18)
node scripts/auto-register.js
```

The registration is **idempotent**: re-running it never duplicates the client
plugin entry in `cordis.patch.yml`. After it finishes, start DSH with `dsh web`
(restart DSH once if it is already running).

> Note: `wrap-client-bundle.mjs` runs automatically as part of `pnpm build`;
> you normally don't need to call it manually.

## Requirements

- Node.js >= 18

## License

MIT
