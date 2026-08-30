/**
 * Interactive prompt compatibility layer.
 *
 * Root cause of "works in PowerShell, breaks in Bash":
 *   - inquirer@8 relies on `readline` raw mode to intercept keypresses.
 *   - That requires `process.stdin` to be a TTY *with working raw mode*.
 *   - PowerShell (conhost / Windows Terminal) provides a real TTY + raw mode → OK.
 *   - Git Bash / MinTTY (and any piped / non-TTY shell) either lack a TTY or
 *     do not deliver keypress events under raw mode → inquirer hangs / ignores
 *     input, so the wizard appears frozen.
 *
 * Solution: route prompts through a capability-aware dispatcher:
 *   1. TTY + raw mode available  → use inquirer (unchanged experience).
 *   2. TTY but raw mode broken   → use a raw-mode-free `readline.question`
 *                                   fallback that works in Git Bash / MinTTY.
 *   3. No TTY (CI / pipe / dumb)  → throw NonInteractiveError so the caller can
 *                                   fall back to args + defaults instead of hanging.
 */

import inquirer from 'inquirer'
import type { DistinctQuestion } from 'inquirer'
import * as readline from 'readline'
import chalk from 'chalk'

/** Thrown when prompts cannot run at all (no TTY / non-interactive context). */
export class NonInteractiveError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'NonInteractiveError'
  }
}

/**
 * Whether the current process is attached to an interactive terminal.
 * Both stdin and stdout must be TTYs.
 */
export function isInteractive(): boolean {
  return Boolean(process.stdin.isTTY) && Boolean(process.stdout.isTTY)
}

/**
 * Whether `stdin` supports raw mode (required by inquirer's keypress handling).
 * Returns false in Git Bash / MinTTY even when isTTY is true, because raw mode
 * either throws or fails to deliver keypress events there.
 */
export function supportsRawMode(): boolean {
  try {
    if (typeof process.stdin.setRawMode !== 'function') return false
    process.stdin.setRawMode(true)
    process.stdin.setRawMode(false)
    return true
  } catch {
    return false
  }
}

/**
 * Heuristic for a broken-but-present TTY (e.g. MinTTY under Git Bash):
 * it reports isTTY but raw mode does not work.
 */
export function isBrokenTty(): boolean {
  return isInteractive() && !supportsRawMode()
}

// ─── Raw-mode-free fallback prompter ─────────────────────────────────────────

type Answers = Record<string, any>

function promptLine(
  rl: readline.Interface,
  message: string,
): Promise<string> {
  return new Promise((resolve) => rl.question(message, resolve))
}

async function askOne(
  rl: readline.Interface,
  q: DistinctQuestion,
  answers: Answers,
): Promise<any> {
  // Support conditional questions (`when`).
  if (typeof (q as any).when === 'function') {
    if (!(q as any).when(answers)) return undefined
  }

  const message = (q.message || (q.name as string) || '').toString()

  const retry = async (): Promise<any> => askOne(rl, q, answers)

  if (q.type === 'confirm') {
    const def: boolean = (q.default as boolean) === undefined ? true : Boolean(q.default)
    const hint = def ? '(Y/n)' : '(y/N)'
    const raw = (await promptLine(rl, `${message} ${chalk.gray(hint)}: `)).trim()
    let val: boolean = raw ? /^(y|yes|true|1)$/i.test(raw) : def
    if (q.validate) {
      const v = (q.validate as any)(val)
      if (v !== true) {
        console.log(chalk.red(`  ${v}`))
        return retry()
      }
    }
    return val
  }

  if (q.type === 'list') {
    const choices = (q.choices as any[]) || []
    const labeled = choices.map((c, i) => {
      const name = typeof c === 'string' ? c : c.name
      const value = typeof c === 'string' ? c : c.value
      return { name, value, index: i + 1 }
    })
    const defaultValue = (q.default as any)
    let defIdx = 1
    if (defaultValue !== undefined) {
      const found = labeled.findIndex((c) => c.value === defaultValue)
      if (found >= 0) defIdx = found + 1
    }
    console.log(message)
    labeled.forEach((c) => console.log(chalk.gray(`  ${c.index}) ${c.name}`)))
    const raw = (await promptLine(rl, `Select [${chalk.gray(String(defIdx))}]: `)).trim()
    const idx = raw ? parseInt(raw, 10) : defIdx
    const choice = labeled.find((c) => c.index === idx)
    if (!choice) {
      console.log(chalk.red('  Invalid selection, please try again.'))
      return retry()
    }
    if (q.validate) {
      const v = (q.validate as any)(choice.value)
      if (v !== true) {
        console.log(chalk.red(`  ${v}`))
        return retry()
      }
    }
    return choice.value
  }

  // input / password (password just won't echo — acceptable in fallback)
  const def = (q.default as any)
  const defHint = def !== undefined && def !== '' ? chalk.gray(` (${def})`) : ''
  const raw = (await promptLine(rl, `${message}${defHint}: `)).trim()
  let val: any = raw === '' && def !== undefined ? def : raw
  if (q.validate) {
    const v = (q.validate as any)(val)
    if (v !== true) {
      console.log(chalk.red(`  ${v}`))
      return retry()
    }
  }
  return val
}

async function fallbackPrompt(prompts: DistinctQuestion[]): Promise<Answers> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  })
  const answers: Answers = {}
  try {
    for (const q of prompts) {
      const value = await askOne(rl, q, answers)
      if (value !== undefined) answers[q.name as string] = value
    }
  } finally {
    rl.close()
  }
  return answers
}

// ─── Public dispatcher ───────────────────────────────────────────────────────

/**
 * Prompt the user with the given questions, choosing the best available backend:
 *
 *  - raw mode works            → inquirer (full experience)
 *  - TTY but raw mode broken   → raw-mode-free readline fallback (Git Bash / MinTTY)
 *  - no TTY at all             → throws NonInteractiveError
 *
 * @param prompts questions (same shape as inquirer's DistinctQuestion[])
 * @param opts.forceFallback   force the raw-mode-free path (useful for testing)
 */
export async function promptQuestions(
  prompts: DistinctQuestion[],
  opts: { forceFallback?: boolean } = {},
): Promise<Answers> {
  if (prompts.length === 0) return {}

  const canInquirer = isInteractive() && supportsRawMode() && !opts.forceFallback

  if (canInquirer) {
    return (await inquirer.prompt(prompts)) as Answers
  }

  if (isInteractive()) {
    // TTY present but raw mode broken (e.g. MinTTY): use the safe fallback.
    if (isBrokenTty()) {
      console.log(
        chalk.gray('  ⓘ Using basic prompt mode (raw mode unavailable in this terminal).'),
      )
    }
    return fallbackPrompt(prompts)
  }

  // No usable TTY → cannot interact.
  throw new NonInteractiveError(
    'Interactive prompts require a TTY, but stdin/stdout are not terminals ' +
      '(e.g. piped input, CI environment, or a non-interactive shell). ' +
      'Pass the required arguments explicitly, e.g. ' +
      chalk.cyan('npx dsh-plugin-create <name> -d "desc" -a "author" -m both') +
      ', or use ' +
      chalk.cyan('--yes') +
      ' to accept all defaults.',
  )
}
