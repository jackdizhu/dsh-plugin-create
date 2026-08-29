# {{PLUGIN_DISPLAY_NAME}}

> {{PLUGIN_DESCRIPTION}}

## Project Structure

```
{{PLUGIN_NAME}}/
├── packages/
│   ├── host/          # Host-side plugin (server)
│   └── client/        # Client-side plugin (browser)
├── package.json
├── tsconfig.json
└── README.md
```

## Installation

```bash
npm install {{PLUGIN_NAME}}
```

## Development

```bash
# Install dependencies
pnpm install

# Build all packages
pnpm build

# Watch mode
pnpm dev
```

## License

MIT
