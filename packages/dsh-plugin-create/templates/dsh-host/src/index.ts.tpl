/**
 * {{PLUGIN_DISPLAY_NAME}} — Host Plugin
 *
 * {{PLUGIN_DESCRIPTION}}
 *
 * @module {{PLUGIN_NAME}}
 */

import type { Context } from '@deepseek-ai/cordis'

/** Plugin name, follows Cordis plugin convention */
export const name = '{{PLUGIN_NAME}}'

/** Injected dependencies */
export const inject = [] as const

/**
 * Plugin apply function
 * @param ctx - Cordis context
 */
export function apply(ctx: Context) {
  ctx.logger.info('{{PLUGIN_DISPLAY_NAME}} host plugin loaded')
}
