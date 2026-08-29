# dsh-plugin-create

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

## Requirements

- Node.js >= 18

## License

MIT
