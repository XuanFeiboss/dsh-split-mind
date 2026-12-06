/**
 * think 工具：执行模型按需把问题交给思考模型。
 *
 * 零上下文参数——思考模型自己读取当前完整会话，避免执行模型重复组织上下文。
 * 任何失败都作为可读的工具结果返回，不会炸掉执行模型的轮次。
 */

import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { ContentBlock, TextBlock } from '@deepseek-ai/dsh-llm'
import type { Config } from './config.js'
import { armedRoute } from './config.js'
import { THINK_TOOL_DESCRIPTION, THINK_TOOL_NAME, renderThinkResult, thinkToolSystemPrompt } from './prompts.js'
import { buildThinkerMessages, callThinker, resolveRoute } from './thinker.js'

export interface ThinkValue {
  ok: boolean
  thinker: string
  thinking?: string
  finishKind?: string
  errorMessage?: string
  inputTokens?: number
  outputTokens?: number
}

function textOfContent(content: readonly ContentBlock[]): string {
  return content
    .filter((block): block is TextBlock => block.type === 'text')
    .map(block => block.text)
    .join('\n')
    .trim()
}

function renderText(value: unknown): string {
  const result = value as ThinkValue
  if (!result.ok) return result.errorMessage ?? '思考模型调用失败。'
  return renderThinkResult(result.thinker, result.thinking ?? '')
}

export function createThinkTool(ctx: Context, getConfig: () => Config) {
  return defineTool({
    name: THINK_TOOL_NAME,
    description: THINK_TOOL_DESCRIPTION,
    parameters: {
      question: {
        type: 'string',
        required: true,
        description: '你要思考模型判断的具体问题。写清楚目标、卡点和可选方案，不要只写“怎么办”。',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          ok: { type: 'boolean' },
          thinker: { type: 'string' },
          thinking: { type: 'string' },
          finishKind: { type: 'string' },
          errorMessage: { type: 'string' },
          inputTokens: { type: 'number' },
          outputTokens: { type: 'number' },
        },
      },
      render: (_args, value): ContentBlock[] => [{ type: 'text', text: renderText(value) }],
    },
    presentCall: (args) => {
      const question = (args as { question?: string }).question ?? ''
      const short = question.length > 80 ? `${question.slice(0, 77)}…` : question
      return { card: 'generic', title: `🧠 思考中${short === '' ? '' : `：${short}`}` }
    },
    presentResult: (_args, result) => {
      const text = textOfContent(result.content)
      return {
        card: 'generic',
        title: result.isError ? '🧠 思考模型调用失败' : '🧠 思考模型建议',
        ...(text === '' ? {} : { content: [{ type: 'text' as const, text }] }),
      }
    },
    async execute(args, exec) {
      const config = getConfig()
      if (!config.enabled) {
        return {
          ok: false,
          thinker: '(off)',
          errorMessage: '分模型已暂停：请在输入框的「分模型」开关中重新启用，或把 split-mind.config.enabled 设为 true。',
        } satisfies ThinkValue
      }
      const agent = exec.agent as Agent | undefined
      if (agent === undefined) {
        return {
          ok: false,
          thinker: '(unknown)',
          errorMessage: 'split-mind：think 工具需要在具体 Agent 会话内调用。',
        } satisfies ThinkValue
      }
      try {
        const resolved = await resolveRoute(ctx, config, agent)
        const selection = armedRoute(config, resolved)
        const tools = ctx.tools.schemas(agent)
        const system = thinkToolSystemPrompt(config, tools)
        const messages = buildThinkerMessages({
          agent,
          maxToolResultChars: config.maxToolResultChars,
        })
        const outcome = await callThinker({
          ctx,
          config,
          selection,
          system,
          messages,
          signal: exec.signal,
          sessionId: agent.session.id,
        })
        if (!outcome.ok) {
          return {
            ok: false,
            thinker: outcome.modelLabel,
            errorMessage: outcome.errorMessage ?? '思考模型调用失败。',
            finishKind: outcome.finishKind,
          } satisfies ThinkValue
        }
        return {
          ok: true,
          thinker: outcome.modelLabel,
          thinking: outcome.text,
          finishKind: outcome.finishKind,
          ...(outcome.usage === undefined
            ? {}
            : { inputTokens: outcome.usage.inputTokens, outputTokens: outcome.usage.outputTokens }),
        } satisfies ThinkValue
      } catch (error) {
        return {
          ok: false,
          thinker: '(unresolved)',
          errorMessage: `split-mind：${error instanceof Error ? error.message : String(error)}`,
        } satisfies ThinkValue
      }
    },
  })
}
