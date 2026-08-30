#!/usr/bin/env node
"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const commander_1 = require("commander");
const chalk_1 = __importDefault(require("chalk"));
const interactive_1 = require("./interactive");
const ora_1 = __importDefault(require("ora"));
const path = __importStar(require("path"));
const fs = __importStar(require("fs-extra"));
const child_process_1 = require("child_process");
const util_1 = require("util");
const utils_1 = require("./utils");
const execAsync = (0, util_1.promisify)(child_process_1.exec);
// ─── Package Info ───────────────────────────────────────────────────────────
const pkg = require('../package.json');
// ─── Program ────────────────────────────────────────────────────────────────
const program = new commander_1.Command();
program
    .name('dsh-plugin-create')
    .description(chalk_1.default.cyan('DSH Plugin Creator') +
    '\n' +
    'Quickly scaffold a new DeepSeek Harness (DSH) plugin from templates.')
    .version(pkg.version)
    .argument('[name]', 'Plugin name (npm package name)')
    .option('-d, --description <desc>', 'Plugin description', '')
    .option('-a, --author <author>', 'Plugin author', '')
    .option('-m, --mode <mode>', 'Plugin mode: host | client | both', 'both')
    .option('-t, --template <template>', 'Custom online template (GitHub owner/repo#branch or URL)', '')
    .option('-o, --output <dir>', 'Output directory (defaults to plugin name)', '')
    .option('--local', 'Use the bundled local template instead of downloading', false)
    .option('--no-ssl-verify', 'Skip SSL certificate verification (for corporate proxy environments)', false)
    .option('--install', 'Automatically run package manager install after generation', false)
    .option('--no-install', 'Skip automatic install after generation', false)
    .option('-y, --yes', 'Non-interactive mode: accept all defaults / CLI-provided args without prompting', false)
    .action(async (nameArg, rawOpts) => {
    console.log();
    console.log(chalk_1.default.bold.cyan('  🔧 DSH Plugin Creator') +
        chalk_1.default.gray(` v${pkg.version}`));
    console.log();
    // ── Normalize CLI options ─────────────────────────────────────────
    let pluginName = (nameArg || '');
    let description = String(rawOpts.description || '');
    let author = String(rawOpts.author || '');
    let mode = String(rawOpts.mode || 'both');
    let template = String(rawOpts.template || '');
    let useLocal = Boolean(rawOpts.local);
    const noSslVerify = Boolean(rawOpts['no-ssl-verify'] || rawOpts.noSslVerify);
    let autoInstall = rawOpts.install === undefined ? undefined : Boolean(rawOpts.install);
    const outputFlag = String(rawOpts.output || '');
    const yes = Boolean(rawOpts.yes);
    const envNonInteractive = Boolean(process.env.CI) ||
        Boolean(process.env.DSH_NONINTERACTIVE) ||
        process.env.TERM === 'dumb';
    // Non-interactive when explicitly requested, forced by env, or no TTY.
    const nonInteractive = yes || envNonInteractive || !(0, interactive_1.isInteractive)();
    // ── Collect answers interactively if not provided via CLI args ────
    const prompts = [];
    if (!pluginName) {
        prompts.push({
            type: 'input',
            name: 'name',
            message: 'Plugin name:',
            validate: (input) => {
                if (!input.trim())
                    return 'Plugin name is required';
                if (!(0, utils_1.isValidName)(input.trim()))
                    return 'Invalid plugin name. Use lowercase letters, numbers, hyphens, or dots. May start with @scope/';
                return true;
            },
        });
    }
    if (!description) {
        prompts.push({
            type: 'input',
            name: 'description',
            message: 'Plugin description:',
            default: 'A DSH plugin',
        });
    }
    if (!author) {
        prompts.push({
            type: 'input',
            name: 'author',
            message: 'Author name:',
            default: '',
        });
    }
    if (!template && !useLocal) {
        prompts.push({
            type: 'list',
            name: 'source',
            message: 'Template source:',
            choices: [
                {
                    name: `Online (default: ${(0, utils_1.parseTemplateRef)().repo}#${(0, utils_1.parseTemplateRef)().branch})`,
                    value: 'online',
                },
                {
                    name: 'Local template package',
                    value: 'local',
                },
            ],
            default: 'online',
        });
        prompts.push({
            type: 'input',
            name: 'customTemplate',
            message: 'Custom template repo (owner/repo#branch, or leave empty for default):',
            when: (answers) => answers.source === 'online',
            default: '',
        });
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
        });
    }
    if (autoInstall === undefined) {
        prompts.push({
            type: 'confirm',
            name: 'install',
            message: 'Install dependencies after generation?',
            default: true,
        });
    }
    // Execute interactive prompts (with TTY / raw-mode compatibility).
    // - PowerShell / real TTY + raw mode → inquirer
    // - Git Bash / MinTTY (TTY but broken raw mode) → raw-mode-free fallback
    // - no TTY / CI / --yes → skip and use args + defaults (never hang)
    let answers = {};
    if (prompts.length > 0 && !nonInteractive) {
        try {
            answers = await (0, interactive_1.promptQuestions)(prompts);
        }
        catch (err) {
            if (err instanceof interactive_1.NonInteractiveError) {
                console.log(chalk_1.default.yellow('  ⚠ ') +
                    chalk_1.default.gray('Non-interactive environment detected; using provided arguments and defaults.'));
            }
            else {
                throw err;
            }
        }
    }
    if (answers.name)
        pluginName = String(answers.name);
    if (answers.description)
        description = String(answers.description);
    if (answers.author)
        author = String(answers.author);
    if (answers.mode)
        mode = String(answers.mode);
    if (answers.source === 'local')
        useLocal = true;
    if (answers.customTemplate)
        template = String(answers.customTemplate);
    if (answers.install !== undefined)
        autoInstall = Boolean(answers.install);
    // Parity with interactive default when running non-interactively.
    if (nonInteractive && autoInstall === undefined)
        autoInstall = true;
    // ── Validate ─────────────────────────────────────────────────────
    if (!(0, utils_1.isValidName)(pluginName)) {
        console.error(chalk_1.default.red(`  ✗ Invalid plugin name: "${pluginName}". Use lowercase letters, numbers, hyphens, or dots.`));
        process.exit(1);
    }
    const displayName = (0, utils_1.toDisplayName)(pluginName);
    // ── Determine output directory ───────────────────────────────────
    const outputDir = outputFlag
        ? path.resolve(outputFlag)
        : path.resolve(process.cwd(), pluginName);
    if (await fs.pathExists(outputDir)) {
        let overwrite = false;
        if (!nonInteractive) {
            try {
                const res = await (0, interactive_1.promptQuestions)([
                    {
                        type: 'confirm',
                        name: 'confirm',
                        message: `Directory "${outputDir}" already exists. Overwrite?`,
                        default: false,
                    },
                ]);
                overwrite = Boolean(res.confirm);
            }
            catch (err) {
                if (err instanceof interactive_1.NonInteractiveError) {
                    overwrite = false;
                }
                else {
                    throw err;
                }
            }
        }
        if (!overwrite) {
            console.log(chalk_1.default.yellow('  ⚠ Aborted (target directory already exists).'));
            console.log(chalk_1.default.gray(`    Remove "${outputDir}" first, or choose a different name.`));
            process.exit(0);
        }
        await fs.remove(outputDir);
    }
    // ── Get template ─────────────────────────────────────────────────
    let templateDir;
    if (useLocal) {
        templateDir = (0, utils_1.getLocalTemplateDir)();
        if (!(await fs.pathExists(templateDir))) {
            console.error(chalk_1.default.red(`  ✗ Local template directory not found: ${templateDir}`));
            process.exit(1);
        }
        console.log(chalk_1.default.gray(`  Using local template: ${templateDir}`));
    }
    else {
        if (noSslVerify) {
            (0, utils_1.setStrictSSL)(false);
            console.log(chalk_1.default.yellow('  ⚠ SSL verification disabled'));
        }
        const spinner = (0, ora_1.default)('  Downloading template...').start();
        try {
            templateDir = await (0, utils_1.downloadTemplate)(template || undefined, noSslVerify);
            spinner.succeed('  Template downloaded');
        }
        catch (err) {
            spinner.fail(`  Failed to download template: ${err.message}`);
            console.log();
            console.log(chalk_1.default.yellow('  💡 If this is a certificate error, try:'));
            console.log(chalk_1.default.gray('     --no-ssl-verify          Skip SSL verification'));
            console.log(chalk_1.default.gray('     --local                  Use local template instead'));
            console.log(chalk_1.default.gray('     GIT_SSL_NO_VERIFY=1 node lib/index.js ...'));
            process.exit(1);
        }
    }
    // ── Generate project ─────────────────────────────────────────────
    const spinner = (0, ora_1.default)(`  Generating ${displayName} plugin (${mode} mode)...`).start();
    const genOpts = {
        name: pluginName,
        description,
        author,
        mode,
        outputDir,
    };
    try {
        await (0, utils_1.generateProject)(genOpts, templateDir);
        spinner.succeed(`  Plugin generated in ${outputDir}`);
    }
    catch (err) {
        spinner.fail(`  Generation failed: ${err.message}`);
        process.exit(1);
    }
    // ── Auto install ─────────────────────────────────────────────────
    if (autoInstall) {
        const pkgManager = mode === 'both' ? 'pnpm' : 'npm';
        const installSpinner = (0, ora_1.default)(`  Installing dependencies with ${pkgManager}...`).start();
        try {
            await execAsync(`${pkgManager} install`, { cwd: outputDir, timeout: 120000 });
            installSpinner.succeed('  Dependencies installed');
        }
        catch (err) {
            installSpinner.warn(`  Install failed (you can run manually): ${err.message}`);
        }
    }
    // ── Summary ──────────────────────────────────────────────────────
    console.log();
    console.log(chalk_1.default.green.bold(`  ✓ ${displayName} created successfully!`));
    console.log();
    console.log(chalk_1.default.bold('  Next steps:'));
    console.log(chalk_1.default.gray(`    cd ${path.relative(process.cwd(), outputDir) || pluginName}`));
    if (!autoInstall) {
        if (mode === 'both') {
            console.log(chalk_1.default.gray('    pnpm install'));
        }
        else {
            console.log(chalk_1.default.gray('    npm install'));
        }
    }
    if (mode === 'both') {
        console.log(chalk_1.default.gray('    pnpm build'));
    }
    else {
        console.log(chalk_1.default.gray('    npm run build'));
    }
    console.log();
    console.log(chalk_1.default.gray('  Edit src/index.ts to add your plugin logic.'));
    console.log();
});
// ─── Parse & Run ────────────────────────────────────────────────────────────
program.parse(process.argv);
//# sourceMappingURL=index.js.map