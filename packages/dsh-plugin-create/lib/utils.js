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
Object.defineProperty(exports, "__esModule", { value: true });
exports.isValidName = isValidName;
exports.toDisplayName = toDisplayName;
exports.toServiceName = toServiceName;
exports.toServiceKey = toServiceKey;
exports.buildVariables = buildVariables;
exports.substituteVariables = substituteVariables;
exports.parseTemplateRef = parseTemplateRef;
exports.setStrictSSL = setStrictSSL;
exports.downloadTemplate = downloadTemplate;
exports.generateProject = generateProject;
exports.getLocalTemplateDir = getLocalTemplateDir;
const fs = __importStar(require("fs-extra"));
const path = __importStar(require("path"));
const os = __importStar(require("os"));
const child_process_1 = require("child_process");
const util_1 = require("util");
// ─── Constants ──────────────────────────────────────────────────────────────
const DEFAULT_TEMPLATE_REPO = 'jackdizhu/dsh-session-tag-manage';
const DEFAULT_TEMPLATE_BRANCH = 'dsh-plugin-create';
/** Characters allowed in plugin names */
const NAME_REGEX = /^(@scope\/)?[a-z][a-z0-9._-]*$/;
// ─── Name Utilities ─────────────────────────────────────────────────────────
/**
 * Validate a plugin name.
 * Must be a valid npm package name: lowercase, may start with @scope/.
 */
function isValidName(name) {
    return NAME_REGEX.test(name);
}
/**
 * Derive display name from plugin name.
 * e.g. "my-cool-plugin" → "My Cool Plugin"
 */
function toDisplayName(name) {
    const base = name.split('/').pop() || name;
    return base
        .replace(/[-_]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
}
/**
 * Derive a camelCase service name from plugin name.
 * e.g. "my-cool-plugin" → "MyCoolPlugin"
 */
function toServiceName(name) {
    const base = name.split('/').pop() || name;
    return base
        .replace(/[-_]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase())
        .replace(/\s+/g, '');
}
/**
 * Derive a camelCase service key from plugin name.
 * e.g. "my-cool-plugin" → "myCoolPlugin"
 */
function toServiceKey(name) {
    const sn = toServiceName(name);
    return sn.charAt(0).toLowerCase() + sn.slice(1);
}
// ─── Variable Substitution ──────────────────────────────────────────────────
/**
 * Build template variables from generate options.
 */
function buildVariables(opts) {
    return {
        PLUGIN_NAME: opts.name,
        PLUGIN_DISPLAY_NAME: toDisplayName(opts.name),
        PLUGIN_DESCRIPTION: opts.description || 'A DSH plugin',
        PLUGIN_AUTHOR: opts.author || '',
        SERVICE_NAME: toServiceName(opts.name),
        SERVICE_KEY: toServiceKey(opts.name),
    };
}
/**
 * Replace all `{{KEY}}` placeholders in content with values from variables.
 */
function substituteVariables(content, variables) {
    let result = content;
    for (const [key, value] of Object.entries(variables)) {
        result = result.split(`{{${key}}}`).join(value);
    }
    return result;
}
// ─── Template Download ──────────────────────────────────────────────────────
/**
 * Parse a template string into download-git-repo format.
 *
 * Supported formats:
 *   - "github:owner/repo#branch"
 *   - "owner/repo#branch"
 *   - "owner/repo" (uses default branch)
 *   - Full GitHub URL → converted to owner/repo
 *
 * Returns: { repo, branch } for download-git-repo
 */
function parseTemplateRef(template) {
    let raw = template || '';
    let branch = DEFAULT_TEMPLATE_BRANCH;
    // Extract branch from URL or ref
    if (raw.includes('#')) {
        const [repoPart, branchPart] = raw.split('#');
        raw = repoPart;
        if (branchPart)
            branch = branchPart;
    }
    // Strip github.com URL prefix
    raw = raw
        .replace(/^https?:\/\/github\.com\//, '')
        .replace(/^github:/, '')
        .replace(/\.git$/, '');
    // Strip trailing slashes and path segments beyond owner/repo
    const parts = raw.replace(/\/$/, '').split('/');
    if (parts.length >= 2) {
        raw = `${parts[0]}/${parts[1]}`;
    }
    if (!raw) {
        raw = DEFAULT_TEMPLATE_REPO;
    }
    return { repo: raw, branch };
}
/**
 * Enable or disable strict SSL verification for Node.js HTTP requests.
 * Useful in corporate proxy environments where the system CA is not trusted by Node.
 */
function setStrictSSL(strict) {
    process.env.NODE_TLS_REJECT_UNAUTHORIZED = strict ? '1' : '0';
}
const execAsync = (0, util_1.promisify)(child_process_1.exec);
/**
 * Download a template from GitHub using git clone.
 * Returns the path to the downloaded directory.
 */
async function downloadTemplate(template, noSslVerify) {
    const { repo, branch } = parseTemplateRef(template);
    const tmpDir = path.join(os.tmpdir(), `dsh-plugin-create-${Date.now()}`);
    await fs.ensureDir(tmpDir);
    // Build git clone command
    const cloneUrl = `https://github.com/${repo}.git`;
    const cmd = `git clone --branch ${branch} --depth 1 --single-branch "${cloneUrl}" "${tmpDir}"`;
    // Set git SSL environment variables if skipping verification
    const env = { ...process.env };
    if (noSslVerify) {
        env.GIT_SSL_NO_VERIFY = '1';
        env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
    }
    try {
        await execAsync(cmd, { env, timeout: 60000 });
    }
    catch (err) {
        // Clean up partial clone
        await fs.remove(tmpDir).catch(() => { });
        throw new Error(`Failed to clone template from ${repo}#${branch}: ${err.stderr || err.message}`);
    }
    return tmpDir;
}
// ─── File Generation ────────────────────────────────────────────────────────
/**
 * Process a single template file: read, substitute variables, write to target.
 */
async function processTemplateFile(srcFile, destFile, variables) {
    const content = await fs.readFile(srcFile, 'utf-8');
    const substituted = substituteVariables(content, variables);
    await fs.ensureDir(path.dirname(destFile));
    await fs.writeFile(destFile, substituted, 'utf-8');
}
/**
 * Copy a file as-is (no variable substitution).
 */
async function copyFileAsIs(srcFile, destFile) {
    await fs.ensureDir(path.dirname(destFile));
    await fs.copyFile(srcFile, destFile);
}
/**
 * Recursively walk a directory and return all file paths.
 */
async function walkDir(dir) {
    const results = [];
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            const subFiles = await walkDir(fullPath);
            results.push(...subFiles);
        }
        else {
            results.push(fullPath);
        }
    }
    return results;
}
/**
 * Write a generated root package.json for the combined monorepo.
 */
async function writeRootPackageJson(outputDir, opts) {
    const pkg = {
        name: opts.name,
        version: '0.1.0',
        description: opts.description || 'A DSH plugin',
        private: true,
        type: 'module',
        scripts: {
            build: 'tsdown && node scripts/wrap-client-bundle.mjs',
            typecheck: 'tsc --noEmit',
            test: 'vitest run',
            'test:coverage': 'vitest run --coverage',
            clean: 'pnpm -r run clean',
            dev: 'dsh web --patch cordis.yml',
            register: 'node scripts/auto-register.js',
            'register:win': 'scripts\\auto-register.cmd',
            'register:unix': './scripts/auto-register.sh',
        },
        devDependencies: {
            '@types/node': '^22.0.0',
            jsdom: '^30.0.1',
            tsdown: '^0.11.0',
            typescript: '^5.7.0',
            vitest: '^3.2.0',
        },
    };
    const dest = path.join(outputDir, 'package.json');
    await fs.writeFile(dest, JSON.stringify(pkg, null, 2) + '\n', 'utf-8');
}
/**
 * Write a generated host-side package.json.
 */
async function writeHostPackageJson(outputDir, opts) {
    const pkg = {
        name: `${opts.name}-host`,
        version: '0.1.0',
        description: opts.description || 'A DSH host plugin',
        type: 'module',
        main: 'dist/index.js',
        types: 'dist/index.d.ts',
        files: ['dist', 'README.md'],
        scripts: {
            clean: 'rm -rf dist',
        },
        keywords: ['dsh-plugin', 'deepseek-harness', 'cordis'],
        author: opts.author || '',
        license: 'MIT',
        dsh: {
            bundle: {
                patch: './cordis.patch.yml',
            },
        },
        peerDependencies: {},
        dependencies: {},
    };
    const dest = path.join(outputDir, 'package.json');
    await fs.writeFile(dest, JSON.stringify(pkg, null, 2) + '\n', 'utf-8');
}
/**
 * Write a generated client-side package.json.
 */
async function writeClientPackageJson(outputDir, opts) {
    const pkg = {
        name: `${opts.name}-client`,
        version: '0.1.0',
        description: opts.description || 'A DSH client plugin',
        type: 'module',
        main: './dist/host.js',
        exports: {
            '.': './dist/host.js',
            './client': './dist/index.cjs',
            './package.json': './package.json',
        },
        files: ['dist', 'README.md'],
        scripts: {
            clean: 'rm -rf dist',
        },
        keywords: ['dsh-plugin', 'deepseek-harness', 'cordis', 'dsh-client'],
        author: opts.author || '',
        license: 'MIT',
        dsh: {
            client: {
                platform: 'web',
            },
        },
        peerDependencies: {},
        dependencies: {},
    };
    const dest = path.join(outputDir, 'package.json');
    await fs.writeFile(dest, JSON.stringify(pkg, null, 2) + '\n', 'utf-8');
}
/**
 * Detect whether a template directory uses local scaffold structure
 * (templates/) or remote repo structure (packages/).
 */
async function detectTemplateLayout(templateDir) {
    const templatesRoot = path.join(templateDir, 'templates');
    if (await fs.pathExists(templatesRoot)) {
        return { kind: 'local', templatesRoot };
    }
    const packagesRoot = path.join(templateDir, 'packages');
    if (await fs.pathExists(packagesRoot)) {
        return { kind: 'remote', packagesRoot };
    }
    throw new Error('Invalid template: neither templates/ nor packages/ directory found.');
}
/**
 * Copy files from srcDir to destDir, applying variable substitution
 * to .tpl files and all text files.
 */
async function copyWithSubstitution(srcDir, destDir, variables) {
    const files = await walkDir(srcDir);
    for (const file of files) {
        const rel = path.relative(srcDir, file);
        const dest = path.join(destDir, rel);
        const destClean = file.endsWith('.tpl')
            ? dest.replace(/\.tpl$/, '')
            : dest;
        await processTemplateFile(file, destClean, variables);
    }
}
/**
 * Find host and client directories inside a packages/ directory.
 * Remote repos may use various naming conventions:
 *   - dsh-session-host / dsh-session-client
 *   - *-host / *-client
 *   - host / client
 */
async function findHostClientDirs(packagesRoot) {
    const entries = await fs.readdir(packagesRoot, { withFileTypes: true });
    const dirs = entries.filter((e) => e.isDirectory());
    let hostDir = '';
    let clientDir = '';
    for (const d of dirs) {
        const name = d.name.toLowerCase();
        if (name.endsWith('-host') || name === 'host') {
            hostDir = path.join(packagesRoot, d.name);
        }
        else if (name.endsWith('-client') || name === 'client') {
            clientDir = path.join(packagesRoot, d.name);
        }
    }
    return { hostDir, clientDir };
}
/**
 * Generate a plugin project from templates.
 *
 * Supports two template layouts:
 *   1. Local scaffold: templates/host/, templates/client/, templates/root/
 *   2. Remote repo:    packages/*-host/, packages/*-client/
 *
 * For mode="host": copies only host-side
 * For mode="client": copies only client-side
 * For mode="both": creates a monorepo with host + client packages
 */
async function generateProject(opts, templateDir) {
    const variables = buildVariables(opts);
    const outputDir = opts.outputDir;
    await fs.ensureDir(outputDir);
    const layout = await detectTemplateLayout(templateDir);
    if (layout.kind === 'local') {
        // ── Local scaffold layout ──────────────────────────────────────────
        const { templatesRoot } = layout;
        if (opts.mode === 'both') {
            const rootDir = path.join(templatesRoot, 'dsh-root');
            const hostDir = path.join(templatesRoot, 'dsh-host');
            const clientDir = path.join(templatesRoot, 'dsh-client');
            if (await fs.pathExists(rootDir)) {
                await copyWithSubstitution(rootDir, outputDir, variables);
            }
            if (await fs.pathExists(hostDir)) {
                await copyWithSubstitution(hostDir, path.join(outputDir, 'packages', 'dsh-host'), variables);
            }
            if (await fs.pathExists(clientDir)) {
                await copyWithSubstitution(clientDir, path.join(outputDir, 'packages', 'dsh-client'), variables);
            }
        }
        else {
            const sideDir = path.join(templatesRoot, `dsh-${opts.mode}`);
            if (await fs.pathExists(sideDir)) {
                await copyWithSubstitution(sideDir, outputDir, variables);
            }
        }
    }
    else {
        // ── Remote repo layout (packages/*-host, packages/*-client) ────────
        const { packagesRoot } = layout;
        const { hostDir, clientDir } = await findHostClientDirs(packagesRoot);
        if (opts.mode === 'both') {
            // Monorepo: copy root-level config + both packages
            const rootEntries = await fs.readdir(templateDir, {
                withFileTypes: true,
            });
            for (const entry of rootEntries) {
                if (entry.name === 'packages' || entry.name === '.git')
                    continue;
                const src = path.join(templateDir, entry.name);
                const dest = path.join(outputDir, entry.name);
                if (entry.isDirectory()) {
                    await fs.copy(src, dest);
                }
                else {
                    await processTemplateFile(src, dest, variables);
                }
            }
            if (hostDir) {
                const hostOutput = path.join(outputDir, 'packages', 'dsh-host');
                await copyWithSubstitution(hostDir, hostOutput, variables);
                // Overwrite host package.json with user's plugin name
                await writeHostPackageJson(hostOutput, opts);
            }
            if (clientDir) {
                const clientOutput = path.join(outputDir, 'packages', 'dsh-client');
                await copyWithSubstitution(clientDir, clientOutput, variables);
                // Overwrite client package.json with user's plugin name
                await writeClientPackageJson(clientOutput, opts);
            }
            // Overwrite root package.json with user's project name
            await writeRootPackageJson(outputDir, opts);
        }
        else if (opts.mode === 'host' && hostDir) {
            await copyWithSubstitution(hostDir, outputDir, variables);
            await writeHostPackageJson(outputDir, opts);
        }
        else if (opts.mode === 'client' && clientDir) {
            await copyWithSubstitution(clientDir, outputDir, variables);
            await writeClientPackageJson(outputDir, opts);
        }
    }
}
/**
 * Use the bundled local template (./templates) as the template source.
 * Returns the absolute path to the template directory.
 */
function getLocalTemplateDir() {
    // Templates are bundled inside this package under ./templates
    return path.resolve(__dirname, '..');
}
//# sourceMappingURL=utils.js.map