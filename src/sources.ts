/** 声明插件自己的消息来源，让预判注记在 UI 里显示为一条上下文而不是用户输入。 */
import type {} from '@deepseek-ai/dsh-llm'

declare module '@deepseek-ai/dsh-llm' {
  interface MessageSourceMap {
    'split-mind': {
      kind: 'split-mind'
      form: 'notice'
      summary: string
    }
  }
}

export interface SplitMindSource {
  kind: 'split-mind'
  form: 'notice'
  summary: string
}
