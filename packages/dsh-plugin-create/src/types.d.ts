declare module 'inquirer' {
  interface DistinctQuestion<T = Record<string, any>> {
    type?: string
    name?: keyof T & string
    message?: string | ((answers: T) => string)
    default?: any
    choices?: Array<{ name: string; value: any } | string>
    validate?: (input: any) => boolean | string | Promise<boolean | string>
    when?: (answers: T) => boolean | Promise<boolean>
    [key: string]: any
  }

  function prompt<T = Record<string, any>>(
    questions: Array<DistinctQuestion<T>>,
  ): Promise<T>

  export { DistinctQuestion, prompt }
  export default { prompt }
}
