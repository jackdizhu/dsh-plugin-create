#!/usr/bin/env node

import { Command } from 'commander'
import chalk from 'chalk'
import type { DistinctQuestion } from 'inquirer'
import {
  promptQuestions,
  NonInteractiveError,
  isInteractive,
} from './interactive'
import ora from 'ora'
import * as path from 'path'
import * as fs from 'fs-extra'
import { exec } from 'child_process'
import { promisify } from 'util'
import {
  type PluginMode,
  type GenerateOptions,
  isValidName,
  toDisplayName,
  downloadTemplate,
  generateProject,
  getLocalTemplateDir,
  parseTemplateRef,
  setStrictSSL,
} from './utils'

const execAsync = promisify(exec)

// ─── Package Info ───────────────────────────────────────────────────────────

const pkg = require('../package.json') as { version: string }

// ─── Program ────────────────────────────────────────────────────────────────

const program = new Command()

program
  .name('dsh-plugin-create')
  .description(
    chalk.cyan('DSH Plugin Creator') +
      '\n' +
      'Quickly scaffold a new DeepSeek Harness (DSH) plugin from templates.',
  )
  .version(pkg.version)
  .argument('[name]', 'Plugin name (npm package name)')
  .option('-d, --description <desc>', 'Plugin description', '')
  .option('-a, --author <author>', 'Plugin author', '')
  .option(
    '-m, --mode <mode>',
    'Plugin mode: host | client | both',
    'both',
  )
  .option(
    '-t, --template <template>',
    'Custom online template (GitHub owner/repo#branch or URL)',
    '',
  )
  .option(
    '-o, --output <dir>',
    'Output directory (defaults to plugin name)',
    '',
  )
  .option(
    '--local',
    'Use the bundled local template instead of downloading',
    false,
  )
  .option(
    '--no-ssl-verify',
    'Skip SSL certificate verification (for corporate proxy environments)',
    false,
  )
  .option(
    '--install',
    'Automatically run package manager install after generation',
    false,
  )
  .option(
    '--no-install',
    'Skip automatic install after generation',
    false,
  )
  .option(
    '-y, --yes',
    'Non-interactive mode: accept all defaults / CLI-provided args without prompting',
    false,
  )
  .action(async (nameArg: string | undefined, rawOpts: Record<string, any>) => {
    console.log()
    console.log(
      chalk.bold.cyan('  🔧 DSH Plugin Creator') +
        chalk.gray(` v${pkg.version}`),
    )
    console.log()

    // ── Normalize CLI options ─────────────────────────────────────────
    let pluginName = (nameArg || '') as string
    let description = String(rawOpts.description || '')
    let author = String(rawOpts.author || '')
    let mode = String(rawOpts.mode || 'both') as PluginMode
    let template = String(rawOpts.template || '')
    let useLocal = Boolean(rawOpts.local)
    const noSslVerify = Boolean(rawOpts['no-ssl-verify'] || rawOpts.noSslVerify)
    let autoInstall = rawOpts.install === undefined ? undefined : Boolean(rawOpts.install)
    const outputFlag = String(rawOpts.output || '')
    const yes = Boolean(rawOpts.yes)
    const envNonInteractive =
      Boolean(process.env.CI) ||
      Boolean(process.env.DSH_NONINTERACTIVE) ||
      process.env.TERM === 'dumb'
    // Non-interactive when explicitly requested, forced by env, or no TTY.
    const nonInteractive = yes || envNonInteractive || !isInteractive()

    // ── Collect answers interactively if not provided via CLI args ────
    const prompts: DistinctQuestion[] = []

    if (!pluginName) {
      prompts.push({
        type: 'input',
        name: 'name',
        message: 'Plugin name:',
        validate: (input: string) => {
          if (!input.trim()) return 'Plugin name is required'
          if (!isValidName(input.trim()))
            return 'Invalid plugin name. Use lowercase letters, numbers, hyphens, or dots. May start with @scope/'
          return true
        },
      })
    }

    if (!description) {
      prompts.push({
        type: 'input',
        name: 'description',
        message: 'Plugin description:',
        default: 'A DSH plugin',
      })
    }

    if (!author) {
      prompts.push({
        type: 'input',
        name: 'author',
        message: 'Author name:',
        default: '',
      })
    }

    if (!template && !useLocal) {
      prompts.push({
        type: 'list',
        name: 'source',
        message: 'Template source:',
        choices: [
          {
            name: `Online (default: ${parseTemplateRef().repo}#${parseTemplateRef().branch})`,
            value: 'online',
          },
          {
            name: 'Local template package',
            value: 'local',
          },
        ],
        default: 'online',
      })

      prompts.push({
        type: 'input',
        name: 'customTemplate',
        message: 'Custom template repo (owner/repo#branch, or leave empty for default):',
        when: (answers: Record<string, string>) => answers.source === 'online',
        default: '',
      })
    }

    if (mode === 'both') {
      prompts.push({
        type: 'list',
        name: 'mode',
        message: 'Plugin mode:',
        choices: [
          {
            name: 'Both (host + client) — recommended',
            value: 'both',
          },
          {
            name: 'Host only (server-side)',
            value: 'host',
          },
          {
            name: 'Client only (browser-side)',
            value: 'client',
          },
        ],
        default: 'both',
      })
    }

    if (autoInstall === undefined) {
      prompts.push({
        type: 'confirm',
        name: 'install',
        message: 'Install dependencies after generation?',
        default: true,
      })
    }

    // Execute interactive prompts (with TTY / raw-mode compatibility).
    // - PowerShell / real TTY + raw mode → inquirer
    // - Git Bash / MinTTY (TTY but broken raw mode) → raw-mode-free fallback
    // - no TTY / CI / --yes → skip and use args + defaults (never hang)
    let answers: Record<string, any> = {}
    if (prompts.length > 0 && !nonInteractive) {
      try {
        answers = await promptQuestions(prompts)
      } catch (err) {
        if (err instanceof NonInteractiveError) {
          console.log(
            chalk.yellow('  ⚠ ') +
              chalk.gray(
                'Non-interactive environment detected; using provided arguments and defaults.',
              ),
          )
        } else {
          throw err
        }
      }
    }

    if (answers.name) pluginName = String(answers.name)
    if (answers.description) description = String(answers.description)
    if (answers.author) author = String(answers.author)
    if (answers.mode) mode = String(answers.mode) as PluginMode
    if (answers.source === 'local') useLocal = true
    if (answers.customTemplate) template = String(answers.customTemplate)
    if (answers.install !== undefined) autoInstall = Boolean(answers.install)
    // Parity with interactive default when running non-interactively.
    if (nonInteractive && autoInstall === undefined) autoInstall = true

    // ── Validate ─────────────────────────────────────────────────────
    if (!isValidName(pluginName)) {
      console.error(
        chalk.red(
          `  ✗ Invalid plugin name: "${pluginName}". Use lowercase letters, numbers, hyphens, or dots.`,
        ),
      )
      process.exit(1)
    }

    const displayName = toDisplayName(pluginName)

    // ── Determine output directory ───────────────────────────────────
    const outputDir = outputFlag
      ? path.resolve(outputFlag)
      : path.resolve(process.cwd(), pluginName)

    if (await fs.pathExists(outputDir)) {
      let overwrite = false
      if (!nonInteractive) {
        try {
          const res = await promptQuestions([
            {
              type: 'confirm',
              name: 'confirm',
              message: `Directory "${outputDir}" already exists. Overwrite?`,
              default: false,
            } as DistinctQuestion,
          ])
          overwrite = Boolean(res.confirm)
        } catch (err) {
          if (err instanceof NonInteractiveError) {
            overwrite = false
          } else {
            throw err
          }
        }
      }
      if (!overwrite) {
        console.log(chalk.yellow('  ⚠ Aborted (target directory already exists).'))
        console.log(
          chalk.gray(`    Remove "${outputDir}" first, or choose a different name.`),
        )
        process.exit(0)
      }
      await fs.remove(outputDir)
    }

    // ── Get template ─────────────────────────────────────────────────
    let templateDir: string

    if (useLocal) {
      templateDir = getLocalTemplateDir()
      if (!(await fs.pathExists(templateDir))) {
        console.error(
          chalk.red(
            `  ✗ Local template directory not found: ${templateDir}`,
          ),
        )
        process.exit(1)
      }
      console.log(chalk.gray(`  Using local template: ${templateDir}`))
    } else {
      if (noSslVerify) {
        setStrictSSL(false)
        console.log(chalk.yellow('  ⚠ SSL verification disabled'))
      }
      const spinner = ora('  Downloading template...').start()
      try {
        templateDir = await downloadTemplate(template || undefined, noSslVerify)
        spinner.succeed('  Template downloaded')
      } catch (err: any) {
        spinner.fail(`  Failed to download template: ${err.message}`)
        console.log()
        console.log(chalk.yellow('  💡 If this is a certificate error, try:'))
        console.log(chalk.gray('     --no-ssl-verify          Skip SSL verification'))
        console.log(chalk.gray('     --local                  Use local template instead'))
        console.log(chalk.gray('     GIT_SSL_NO_VERIFY=1 node lib/index.js ...'))
        process.exit(1)
      }
    }

    // ── Generate project ─────────────────────────────────────────────
    const spinner = ora(`  Generating ${displayName} plugin (${mode} mode)...`).start()

    const genOpts: GenerateOptions = {
      name: pluginName,
      description,
      author,
      mode,
      outputDir,
    }

    try {
      await generateProject(genOpts, templateDir)
      spinner.succeed(`  Plugin generated in ${outputDir}`)
    } catch (err: any) {
      spinner.fail(`  Generation failed: ${err.message}`)
      process.exit(1)
    }

    // ── Auto install ─────────────────────────────────────────────────
    if (autoInstall) {
      const pkgManager = mode === 'both' ? 'pnpm' : 'npm'
      const installSpinner = ora(`  Installing dependencies with ${pkgManager}...`).start()
      try {
        await execAsync(`${pkgManager} install`, { cwd: outputDir, timeout: 120000 })
        installSpinner.succeed('  Dependencies installed')
      } catch (err: any) {
        installSpinner.warn(`  Install failed (you can run manually): ${err.message}`)
      }
    }

    // ── Summary ──────────────────────────────────────────────────────
    console.log()
    console.log(chalk.green.bold(`  ✓ ${displayName} created successfully!`))
    console.log()
    console.log(chalk.bold('  Next steps:'))
    console.log(chalk.gray(`    cd ${path.relative(process.cwd(), outputDir) || pluginName}`))

    if (!autoInstall) {
      if (mode === 'both') {
        console.log(chalk.gray('    pnpm install'))
      } else {
        console.log(chalk.gray('    npm install'))
      }
    }

    if (mode === 'both') {
      console.log(chalk.gray('    pnpm build'))
    } else {
      console.log(chalk.gray('    npm run build'))
    }

    console.log()
    console.log(
      chalk.gray(
        '  Edit src/index.ts to add your plugin logic.',
      ),
    )
    console.log()
  })

// ─── Parse & Run ────────────────────────────────────────────────────────────

program.parse(process.argv)
