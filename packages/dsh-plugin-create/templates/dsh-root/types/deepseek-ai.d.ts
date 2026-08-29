/**
 * @deepseek-ai mock type declarations
 *
 * For local development and testing.
 * At runtime these are provided by the DSH host framework.
 */

declare module '@deepseek-ai/cordis' {
  export interface Context {
    webServer: {
      register(route: {
        kind: 'exact' | 'prefix'
        path: string
        handler: (req: any, res: any) => void
      }): void
    }
    logger: {
      info(...args: any[]): void
      warn(...args: any[]): void
      error(...args: any[]): void
    }
  }
}

declare module '@deepseek-ai/dsh-host-webserver' {
  // empty
}

declare module '@deepseek-ai/dsh-client-runtime/client' {
  export interface ClientContext {
    slots: any
  }
}
