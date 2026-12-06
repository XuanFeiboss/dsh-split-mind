/**
 * 自动预判：每个用户轮次的第一步之前，先让思考模型读完整会话，
 * 把一份预判笔记作为内部上下文注入执行模型的同一批消息。
 *
 * 只挂在 agent/pre-step 的 step === 1；失败、超时、取消都静默放行，
 * 绝不阻塞执行模型。
 */

import type { Context } from '@deepseek-ai/cordis'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { Config } from './config.js'
import { armedRoute } from './config.js'
import { isSubagent, shouldAutoPlan } from './policy.js'
import { autoPlanRequestText, autoPlanSystemPrompt, renderPlanNote, THINK_TOOL_NAME } from './prompts.js'
import type { SplitMindSource } from './sources.js'
import { buildThinkerMessages, callThinker, resolveRoute } from './thinker.js'

export function registerAutoPlan(ctx: Context, getConfig: () => Config): () => void {
  const disposers = new Map<Agent, () => void>()

  const disposeFor = (agent: Agent): void => {
    const dispose = disposers.get(agent)
    if (dispose !== undefined) {
      dispose()
      disposers.delete(agent)
    }
  }

  const offCreated = ctx.on('agent/created', ({ agent }) => {
    disposeFor(agent)
    const offPreStep = agent.ctx.on('agent/pre-step', async (payload, next) => {
      const decision = await next()
      if (decision.kind !== 'enter') return decision
      const config = getConfig()
      if (!shouldAutoPlan({ config, agent, step: payload.step, messages: decision.messages })) return decision

      try {
        const tools = ctx.tools.schemas(agent)
        const resolved = await resolveRoute(ctx, config, agent)
        const selection = armedRoute(config, resolved)
        const messages = buildThinkerMessages({
          agent,
          extra: decision.messages,
          maxToolResultChars: config.maxToolResultChars,
          toolName: THINK_TOOL_NAME,
        })
        const outcome = await callThinker({
          ctx,
          config,
          selection,
          system: autoPlanSystemPrompt(config, tools),
          messages,
          signal: payload.signal,
          sessionId: agent.session.id,
        })
        if (!outcome.ok) {
          if (config.debug) console.warn(`[split-mind] 自动预判失败，已跳过：${outcome.errorMessage ?? '未知错误'}`)
          return decision
        }
        const note = createUserMessage({
          content: [{ type: 'text', text: renderPlanNote(outcome.modelLabel, outcome.text) }],
          source: {
            kind: 'split-mind',
            form: 'notice',
            summary: `思考模型预判：${outcome.text.replace(/\s+/g, ' ').slice(0, 80)}`,
          } satisfies SplitMindSource,
        })
        if (config.debug) console.log(`[split-mind] 自动预判完成 ${outcome.modelLabel} ${outcome.elapsedMs}ms`)
        return { ...decision, messages: [...decision.messages, note] }
      } catch (error) {
        if (config.debug) console.warn('[split-mind] 自动预判异常，已跳过：', error)
        return decision
      }
    })

    // 子智能体默认不注册 think：用 scoped restriction 把全局工具挡掉，不改变全局注册。
    let offGating: (() => void) | undefined
    const config = getConfig()
    if (config.thinkTool && !config.applyToSubagents && isSubagent(agent)) {
      try {
        offGating = agent.ctx.tools.restrict({ deny: [THINK_TOOL_NAME] })
      } catch (error) {
        if (config.debug) console.warn('[split-mind] 子智能体 think 工具屏蔽失败：', error)
      }
    }
    const combined = () => {
      offPreStep()
      offGating?.()
    }
    disposers.set(agent, combined)
    return undefined
  })

  const offDisposed = ctx.on('agent/disposed', (payload) => {
    disposeFor(payload.agent)
  })

  return () => {
    offCreated()
    offDisposed()
    for (const dispose of disposers.values()) dispose()
    disposers.clear()
  }
}
