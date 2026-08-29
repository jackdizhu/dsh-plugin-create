/**
 * {{PLUGIN_DISPLAY_NAME}} — Client Plugin
 *
 * {{PLUGIN_DESCRIPTION}}
 *
 * @module {{PLUGIN_NAME}}-client
 */

import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'

/** Plugin name, follows Cordis plugin convention */
export const name = '{{PLUGIN_NAME}}-client'

/** Injected dependencies */
export const inject = [] as const

/**
 * Plugin apply function
 * @param ctx - Client context
 */
export function apply(ctx: ClientContext) {
  console.log('[{{PLUGIN_DISPLAY_NAME}}] Client plugin loaded')
}
