#!/usr/bin/env node
/**
 * {{PLUGIN_DISPLAY_NAME}} - Client Bundle Wrapper
 *
 * tsdown cannot output trailing wrapper, so after build this script
 * wraps dist/index.cjs into DSH's self-registering format:
 *
 *   window.__ModuleLoader__.load({
 *     id: "<package-name>",
 *     factory: (require) => {
 *       var module = { exports: {} };
 *       var exports = module.exports;
 *       ...CJS body...
 *       return module.exports;
 *     }
 *   });
 *
 * Consistent with @deepseek-ai official client bundles.
 */

import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const PACKAGE_NAME = '{{PLUGIN_NAME}}-client'
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const BUNDLE_PATH = join(ROOT, 'packages', 'dsh-client', 'dist', 'index.cjs')

if (!existsSync(BUNDLE_PATH)) {
  console.error(`[wrap-client-bundle] Bundle not found: ${BUNDLE_PATH}`)
  console.error('Run "pnpm build" first.')
  process.exit(1)
}

const raw = readFileSync(BUNDLE_PATH, 'utf8').trim()
if (raw.includes('window.__ModuleLoader__.load(')) {
  console.warn('[wrap-client-bundle] Bundle already wrapped, skipping')
  process.exit(0)
}

const wrapped = [
  'window.__ModuleLoader__.load({',
  `  id: ${JSON.stringify(PACKAGE_NAME)},`,
  '  factory: (require) => {',
  '    var module = { exports: {} };',
  '    var exports = module.exports;',
  '    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });',
  raw.split('\n').map((line) => `    ${line}`).join('\n'),
  '    return module.exports;',
  '  }',
  '});',
  '',
].join('\n')

writeFileSync(BUNDLE_PATH, wrapped)
console.log(`[wrap-client-bundle] Wrapped: ${BUNDLE_PATH}`)
