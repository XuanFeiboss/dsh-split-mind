/**
 * 思考模型的侧调用：模型自动挑选、消息裁剪、超时、错误降级与流聚合。
 *
 * 这里直接走 ctx.llm.stream()，复用 DSH 已注册的 provider 与凭据；
 * 不进入 agent loop，因此不会触发工具、审批或额外的轮次。
 */

import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import {
  createUserMessage,
  type ContentBlock,
  type FinishReason,
  type GenerateOptions,
  type Message,
  type ReasoningEffortId,
  type StreamChunk,
  type TokenUsage,
  type UserMessage,
} from '@deepseek-ai/dsh-llm'
import type { SessionId } from '@deepseek-ai/dsh-session'
import type { ArmedRoute, Config } from './config.js'
import { configuredRoute } from './config.js'
import type { AgentLike } from './policy.js'
import { stripBinaryBlocks } from './policy.js'
import type { SplitMindSource } from './sources.js'

export interface ThinkerOutcome {
  readonly ok: boolean
  readonly text: string
  readonly modelLabel: string
  readonly finishKind: string
  readonly usage?: TokenUsage
  readonly errorMessage?: string
  readonly elapsedMs: number
}

export interface ThinkerCallInput {
  readonly ctx: Context
  readonly config: Config
  readonly selection: ArmedRoute
  readonly system: string
  readonly messages: Message[]
  readonly signal?: AbortSignal
  readonly sessionId?: SessionId
}

type AgentWithRoute = AgentLike & {
  model?: { current(): { provider: string; model: string; reasoningEffort?: string } | undefined }
  options?: object
}

function modelLabel(provider: string, model: string, effort: string | undefined): string {
  return effort === undefined || effort === '' ? `${provider}/${model}` : `${provider}/${model}@${effort}`
}

function executorSelection(agent: AgentWithRoute): { provider: string; model: string; reasoningEffort?: string } | undefined {
  const current = agent.model?.current()
  if (current !== undefined && current.provider !== '' && current.model !== '') return { ...current }
  const options = agent.options as { provider?: string; model?: string; reasoningEffort?: string } | undefined
  if (options?.provider !== undefined && options?.model !== undefined) {
    return {
      provider: options.provider,
      model: options.model,
      ...(options.reasoningEffort === undefined ? {} : { reasoningEffort: options.reasoningEffort }),
    }
  }
  return undefined
}

/**
 * 解析实际使用的思考路由：
 * 1. 显式配置的 provider/model 优先；
 * 2. provider 留空则沿用执行模型的 provider；
 * 3. model 留空则自动挑一个 pro / reasoner 类模型，找不到就回退执行模型。
 */
export async function resolveRoute(ctx: Context, config: Config, agent: AgentWithRoute): Promise<{ provider: string; model: string; reasoningEffort?: string; note?: string }> {
  const configured = configuredRoute(config)
  const executor = executorSelection(agent)
  let provider = configured.provider !== '' ? configured.provider : executor?.provider ?? ''
  if (provider === '') throw new Error('split-mind：没有可用的 provider，请配置 thinker.provider 或先选择会话模型')

  let model = configured.model
  let note: string | undefined
  if (model === '') {
    const fallback = executor !== undefined && executor.provider === provider ? executor.model : undefined
    try {
      const models = await ctx.llm.listModels(provider)
      const ids = models.map(info => info.id)
      const preferred = ids.find(id => /(^|[-_/])v?\d*\.?\d*-?pro($|[-_/])/i.test(id))
        ?? ids.find(id => /(^|[-_/])(reasoner|r1|thinking|think)($|[-_/])/i.test(id))
        ?? ids.find(id => /pro/i.test(id))
      model = preferred ?? fallback ?? ids[0] ?? ''
      if (preferred !== undefined && preferred !== fallback) note = `自动选择思考模型 ${preferred}`
    } catch {
      // 配置的 provider 不存在/未就绪时，退回执行模型所在路由，至少保证 think 可用。
      if (executor !== undefined && executor.provider !== provider) {
        provider = executor.provider
        model = executor.model
        note = `provider ${configured.provider} 不可用，已回退执行模型路由`
      } else {
        model = fallback ?? ''
      }
    }
    if (model === '' && executor !== undefined && executor.provider !== provider) {
      provider = executor.provider
      model = executor.model
      note = `provider ${configured.provider} 没有可用模型，已回退执行模型路由`
    }
  }
  if (model === '') throw new Error('split-mind：无法确定思考模型，请在 thinker.model 中显式指定')
  return {
    provider,
    model,
    ...(configured.reasoningEffort === undefined ? {} : { reasoningEffort: configured.reasoningEffort }),
    ...(note === undefined ? {} : { note }),
  }
}

function isUnsupportedEffort(message: string | undefined): boolean {
  if (message === undefined) return false
  const upper = message.toUpperCase()
  return upper.includes('UNSUPPORTED_REASONING_EFFORT') || upper.includes('DOES NOT SUPPORT REASONING EFFORT')
}

function isContextOverflow(message: string | undefined): boolean {
  if (message === undefined) return false
  const upper = message.toUpperCase()
  return upper.includes('CONTEXT_WINDOW_EXCEEDED')
    || upper.includes('CONTEXT LENGTH EXCEEDED')
    || upper.includes('CONTEXTWINDOW')
    || upper.includes('TOO MANY TOKENS')
}

function truncateText(text: string, limit: number): string {
  if (limit <= 0 || text.length <= limit) return text
  return `${text.slice(0, Math.max(0, limit - 1))}…`
}

/** 把单条工具结果压到预算内；返回原对象或新对象。 */
function shrinkToolResults(message: Message, limit: number): Message {
  if (limit <= 0 || message.role !== 'tool') return message
  let changed = false
  const content = message.content.map((block): ContentBlock => {
    if (block.type !== 'text') return block
    const text = truncateText(block.text, limit)
    if (text === block.text) return block
    changed = true
    return { ...block, text }
  })
  return changed ? { ...message, content } : message
}

function isToolMessage(message: Message | undefined): boolean {
  return message !== undefined && message.role === 'tool'
}

/**
 * 清掉没有配对结果的工具调用与孤儿工具结果。
 *
 * think 在并行工具调用中执行时，最后一条 assistant 消息里可能同时有
 * think 和别的 in-flight 调用；直接转发会让 provider 因“工具调用缺少结果”拒绝。
 * 只保留已经有结果的调用，并把变空的 assistant 消息整条去掉。
 */
function sanitizeToolPairs(messages: readonly Message[]): Message[] {
  const resultIds = new Set<string>()
  for (const message of messages) {
    if (message.role === 'tool') resultIds.add(message.toolCallId)
  }
  const callIds = new Set<string>()
  const kept: Message[] = []
  for (const message of messages) {
    if (message.role === 'assistant') {
      const content = message.content.filter((block) => {
        if (block.type !== 'tool-call') return true
        return resultIds.has(block.id)
      })
      for (const block of content) {
        if (block.type === 'tool-call') callIds.add(block.id)
      }
      if (content.length === 0) continue
      kept.push(content.length === message.content.length ? message : { ...message, content })
    } else if (message.role === 'tool') {
      if (callIds.has(message.toolCallId)) kept.push(message)
    } else {
      kept.push(message)
    }
  }
  return kept
}

function userNudge(text: string): UserMessage {
  return createUserMessage({
    content: [{ type: 'text', text }],
    source: { kind: 'split-mind', form: 'notice', summary: text.slice(0, 120) } satisfies SplitMindSource,
  })
}

function ensureUserTail(messages: Message[]): Message[] {
  if (messages.length === 0) return [userNudge('请基于以上对话给出你的思考。')]
  const last = messages[messages.length - 1]
  if (last !== undefined && last.role === 'user') return messages
  return [...messages, userNudge('请基于以上对话给出你的思考结果。')]
}

/**
 * 组装发给思考模型的消息：
 * - 丢掉会话自带的 system（我们会换成思考模型自己的 system）；
 * - 丢掉 developer 工具增删记录（思考模型不传工具）；
 * - 图片/文件替换为文字占位；
 * - 工具结果按预算截断；
 * - 剥掉 in-flight think 调用，保证以 user 结尾。
 */
export function buildThinkerMessages(input: {
  agent: Agent
  extra?: readonly Message[]
  maxToolResultChars: number
}): Message[] {
  const history = input.agent.session.deriveMessages()
    .filter(message => message.role !== 'system' && message.role !== 'developer')
  const combined = [...history, ...(input.extra ?? [])]
  const prepared = combined
    .map(message => stripBinaryBlocks(message) as Message)
    .map(message => shrinkToolResults(message, input.maxToolResultChars))
  return ensureUserTail(sanitizeToolPairs(prepared))
}

/** 上下文溢出时的尾部截断：保留最近 N 条，去掉开头的孤儿工具结果。 */
export function truncateForContext(messages: readonly Message[], keep: number): Message[] {
  if (messages.length <= 4) return [...messages]
  const keepCount = Math.max(4, Math.min(keep, messages.length))
  let tail = messages.slice(-keepCount)
  while (tail.length > 0 && isToolMessage(tail[0])) tail = tail.slice(1)
  if (tail.length === 0) tail = messages.slice(-4)
  const notice = createUserMessage({
    content: [{ type: 'text', text: '[split-mind] 上下文过长，早期会话已截断；请依据最近的活动继续思考。' }],
    source: { kind: 'split-mind', form: 'notice', summary: '上下文过长，已截断早期会话' } satisfies SplitMindSource,
  })
  return ensureUserTail([notice, ...tail])
}

interface AttemptResult {
  readonly finish: FinishReason
  readonly text: string
  readonly reasoning: string
  readonly usage?: TokenUsage
}

async function runAttempt(ctx: Context, input: ThinkerCallInput, messages: readonly Message[], effort: string | undefined, signal: AbortSignal): Promise<AttemptResult> {
  let text = ''
  let reasoning = ''
  let usage: TokenUsage | undefined
  let finish: FinishReason | undefined
  const options: GenerateOptions = {
    provider: input.selection.provider,
    model: input.selection.model,
    messages: [...messages],
    system: input.system,
    maxTokens: input.selection.maxTokens,
    signal,
    ...(input.sessionId === undefined ? {} : { sessionId: input.sessionId }),
    ...(effort === undefined || effort === '' ? {} : { reasoningEffort: effort as ReasoningEffortId }),
  }
  for await (const chunk of ctx.llm.stream(options) as AsyncIterable<StreamChunk>) {
    if (chunk.type === 'text-delta') text += chunk.text
    else if (chunk.type === 'reasoning-delta') reasoning += chunk.text
    else if (chunk.type === 'usage') usage = chunk.usage
    else if (chunk.type === 'finish') finish = chunk.reason
  }
  if (finish === undefined) {
    return {
      finish: { kind: 'error', failure: { message: 'split-mind: stream ended without a finish chunk', code: 'SPLIT_MIND_NO_FINISH' } },
      text,
      reasoning,
      ...(usage === undefined ? {} : { usage }),
    }
  }
  return { finish, text, reasoning, ...(usage === undefined ? {} : { usage }) }
}

function failureText(finish: FinishReason): string | undefined {
  if (finish.kind === 'error') return `思考模型调用失败：${finish.failure.code}: ${finish.failure.message}`
  if (finish.kind === 'aborted') return `思考模型调用已取消：${finish.failure.message}`
  return undefined
}

function combineSignals(signal: AbortSignal | undefined, timeoutMs: number): { signal: AbortSignal; dispose: () => void } {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new Error(`split-mind: 思考模型调用超时（${timeoutMs}ms）`)), timeoutMs)
  const onAbort = (): void => controller.abort(signal?.reason)
  if (signal !== undefined) {
    if (signal.aborted) controller.abort(signal.reason)
    else signal.addEventListener('abort', onAbort, { once: true })
  }
  return {
    signal: controller.signal,
    dispose: () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
    },
  }
}

/**
 * 调用思考模型；失败时按“档位不支持 → 去档位”“上下文溢出 → 尾部截断”依次降级。
 * 所有失败都返回结构化结果，不向调用方抛异常。
 */
export async function callThinker(input: ThinkerCallInput): Promise<ThinkerOutcome> {
  const started = Date.now()
  const label = modelLabel(input.selection.provider, input.selection.model, input.selection.reasoningEffort)
  const timeout = combineSignals(input.signal, input.selection.timeoutMs)
  let messages = input.messages
  let effort = input.selection.reasoningEffort
  let lastError: string | undefined
  try {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      if (timeout.signal.aborted) {
        lastError = `思考模型调用已取消：${String((timeout.signal.reason as Error | undefined)?.message ?? timeout.signal.reason ?? 'aborted')}`
        break
      }
      let result: AttemptResult
      try {
        result = await runAttempt(input.ctx, input, messages, effort, timeout.signal)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        lastError = `思考模型调用异常：${message}`
        if (isUnsupportedEffort(message) && effort !== undefined && effort !== '') {
          effort = undefined
          continue
        }
        if (isContextOverflow(message) && messages.length > 8) {
          messages = sanitizeToolPairs(truncateForContext(messages, input.config.historyMessages))
          continue
        }
        break
      }

      const text = result.text.trim() !== '' ? result.text.trim() : result.reasoning.trim()
      const problem = failureText(result.finish)
      if (problem === undefined && text !== '') {
        const elapsedMs = Date.now() - started
        if (input.config.debug) {
          console.log(`[split-mind] 思考调用完成 ${label} ${elapsedMs}ms ${text.length}字`)
        }
        return {
          ok: true,
          text,
          modelLabel: label,
          finishKind: result.finish.kind,
          ...(result.usage === undefined ? {} : { usage: result.usage }),
          elapsedMs,
        }
      }

      lastError = problem ?? '思考模型返回了空内容'
      if (isUnsupportedEffort(problem) && effort !== undefined && effort !== '') {
        effort = undefined
        continue
      }
      if (isContextOverflow(problem) && messages.length > 8) {
        messages = sanitizeToolPairs(truncateForContext(messages, input.config.historyMessages))
        continue
      }
      break
    }
  } finally {
    timeout.dispose()
  }
  if (input.config.debug) console.warn(`[split-mind] 思考调用失败 ${label}：${lastError ?? '未知错误'}`)
  return {
    ok: false,
    text: '',
    modelLabel: label,
    finishKind: 'error',
    errorMessage: lastError ?? '思考模型调用失败',
    elapsedMs: Date.now() - started,
  }
}
