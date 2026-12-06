/**
 * 纯策略函数：谁该自动预判、请求算不算复杂、消息里有没有图片。
 * 不依赖 Cordis，便于单测。
 */

import type { ContentBlock, UserMessage } from '@deepseek-ai/dsh-llm'
import type { Config } from './config.js'

/** 运行时只需要的最小 agent 形状。 */
export interface AgentLike {
  options?: object
  session?: { header?: { origin?: string } }
}

/** 是否为委派子智能体（subagent / workflow worker / ralph 轮次）。 */
export function isSubagent(agent: AgentLike | undefined): boolean {
  if (agent === undefined) return false
  const depth = (agent.options as { subagentDepth?: unknown } | undefined)?.subagentDepth
  if (typeof depth === 'number' && depth >= 1) return true
  return agent.session?.header?.origin === 'subagent'
}

/** 复杂任务关键词；短请求命中它们也值得先想一遍。 */
const COMPLEX_HINTS = [
  /为什么|怎么|如何|实现|修复|排查|分析|设计|重构|优化|部署|测试|报错|错误|失败|写一个|做一个|帮我|迁移|升级|对比|方案|架构|性能|安全|规划|评审|审查|定位|复现/i,
  /\b(debug|fix|implement|refactor|design|analy[sz]e|optimi[sz]e|deploy|migrat|compare|plan|review|investigat|reproduce|architecture|performance)\b/i,
]

/** 从用户消息里提取纯文本（忽略图片/文件块）。 */
export function userText(messages: readonly UserMessage[]): string {
  const parts: string[] = []
  for (const message of messages) {
    if (message.source?.kind !== 'user') continue
    for (const block of message.content) {
      if (block.type === 'text') parts.push(block.text)
    }
  }
  return parts.join('\n').trim()
}

/** 消息里是否含图片/文件块。 */
export function hasBinaryContent(messages: readonly UserMessage[]): boolean {
  return messages.some(message =>
    message.content.some((block: ContentBlock) => block.type === 'image' || block.type === 'file'),
  )
}

/** 是否有真正的用户输入（而不是插件注入的上下文）。 */
export function hasRealUserInput(messages: readonly UserMessage[]): boolean {
  return messages.some(message => message.source?.kind === 'user' && message.content.some(block => block.type === 'text' && block.text.trim() !== ''))
}

/** smart 模式：请求是否足够复杂，值得先让思考模型预判。 */
export function isComplexRequest(text: string, minChars: number): boolean {
  const trimmed = text.trim()
  if (trimmed === '') return false
  if (trimmed.length >= minChars) return true
  return COMPLEX_HINTS.some(pattern => pattern.test(trimmed))
}

export interface AutoPlanInput {
  config: Config
  agent: AgentLike | undefined
  /** 当前步骤号；只有每个用户轮次的第一步才预判。 */
  step: number
  /** 本步被领取的消息（尚未写入会话日志）。 */
  messages: readonly UserMessage[]
}

/** 是否应该在这一步之前自动跑一次思考模型。 */
export function shouldAutoPlan(input: AutoPlanInput): boolean {
  const { config, agent, step, messages } = input
  if (!config.enabled || config.autoPlan === 'off') return false
  if (step !== 1) return false
  if (!config.applyToSubagents && isSubagent(agent)) return false
  if (!hasRealUserInput(messages)) return false
  if (config.autoPlan === 'always') return true
  const text = userText(messages)
  // 纯图片请求没有可读文本，思考模型无从下手；交给执行模型直接看。
  if (text === '' && hasBinaryContent(messages)) return false
  return isComplexRequest(text, config.autoPlanMinChars)
}

/** 把消息里的图片/文件块替换成文字占位，避免思考模型不支持多模态时整次调用失败。 */
export function stripBinaryBlocks<T extends { readonly content: readonly ContentBlock[] }>(message: T): T {
  let changed = false
  const content = message.content.map((block): ContentBlock => {
    if (block.type === 'image') {
      changed = true
      return { type: 'text', text: '[图片已省略：思考模型不接收图片内容]' }
    }
    if (block.type === 'file') {
      changed = true
      return { type: 'text', text: '[文件已省略：思考模型不接收文件附件]' }
    }
    return block
  })
  return changed ? { ...message, content } : message
}

/** 是否包含 thinking 工具调用块（用于剥掉 in-flight 调用）。 */
export function isThinkToolCall(block: ContentBlock, toolName: string): boolean {
  return block.type === 'tool-call' && block.name === toolName
}
