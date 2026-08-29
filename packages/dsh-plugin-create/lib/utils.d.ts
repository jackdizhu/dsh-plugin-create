export type PluginMode = 'host' | 'client' | 'both';
export interface GenerateOptions {
    /** Plugin name (npm package name) */
    name: string;
    /** Plugin description */
    description: string;
    /** Plugin author */
    author: string;
    /** Plugin mode: host, client, or both */
    mode: PluginMode;
    /** Target output directory */
    outputDir: string;
    /** Custom template repo (GitHub URL or owner/repo format) */
    template?: string;
}
export interface TemplateVariables {
    PLUGIN_NAME: string;
    PLUGIN_DISPLAY_NAME: string;
    PLUGIN_DESCRIPTION: string;
    PLUGIN_AUTHOR: string;
    SERVICE_NAME: string;
    SERVICE_KEY: string;
}
/**
 * Validate a plugin name.
 * Must be a valid npm package name: lowercase, may start with @scope/.
 */
export declare function isValidName(name: string): boolean;
/**
 * Derive display name from plugin name.
 * e.g. "my-cool-plugin" → "My Cool Plugin"
 */
export declare function toDisplayName(name: string): string;
/**
 * Derive a camelCase service name from plugin name.
 * e.g. "my-cool-plugin" → "MyCoolPlugin"
 */
export declare function toServiceName(name: string): string;
/**
 * Derive a camelCase service key from plugin name.
 * e.g. "my-cool-plugin" → "myCoolPlugin"
 */
export declare function toServiceKey(name: string): string;
/**
 * Build template variables from generate options.
 */
export declare function buildVariables(opts: GenerateOptions): TemplateVariables;
/**
 * Replace all `{{KEY}}` placeholders in content with values from variables.
 */
export declare function substituteVariables(content: string, variables: TemplateVariables): string;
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
export declare function parseTemplateRef(template?: string): {
    repo: string;
    branch: string;
};
/**
 * Enable or disable strict SSL verification for Node.js HTTP requests.
 * Useful in corporate proxy environments where the system CA is not trusted by Node.
 */
export declare function setStrictSSL(strict: boolean): void;
/**
 * Download a template from GitHub using git clone.
 * Returns the path to the downloaded directory.
 */
export declare function downloadTemplate(template?: string, noSslVerify?: boolean): Promise<string>;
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
export declare function generateProject(opts: GenerateOptions, templateDir: string): Promise<void>;
/**
 * Use the bundled local template (./templates) as the template source.
 * Returns the absolute path to the template directory.
 */
export declare function getLocalTemplateDir(): string;
//# sourceMappingURL=utils.d.ts.map