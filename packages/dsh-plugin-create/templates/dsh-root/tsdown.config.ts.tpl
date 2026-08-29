import { defineConfig } from 'tsdown'

export default defineConfig([
  // Host package (ESM)
  {
    entry: ['packages/dsh-host/src/index.ts'],
    outDir: 'packages/dsh-host/dist',
    format: 'esm',
    target: 'es2024',
    external: ['@deepseek-ai/*'],
  },
  // Client Node side (ESM) — empty plugin for loader entry
  {
    entry: ['packages/dsh-client/src/host.ts'],
    outDir: 'packages/dsh-client/dist',
    format: 'esm',
    target: 'es2024',
  },
  // Client browser side (CJS) — wrapped by wrap-client-bundle.mjs after build
  {
    entry: ['packages/dsh-client/src/index.ts'],
    outDir: 'packages/dsh-client/dist',
    format: 'cjs',
    target: 'es2024',
  },
])
