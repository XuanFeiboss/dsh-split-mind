/**
 * dsh-split-mind —— DeepSeek Harness 的分模型思考/执行插件。
 *
 * 三个面：
 *   1. think 工具：执行模型按需把难题交给思考模型；
 *   2. 自动预判：每个用户轮次的第一步前，思考模型先给执行模型一份计划笔记；
 *   3. 常驻提示段 + 技能：把“想”和“做”的边界讲清楚。
 */

import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-tools'
import type {} from '@deepseek-ai/dsh-system-prompt'
import type {} from '@deepseek-ai/dsh-skill'
import { Config as ConfigSchema, type Config, configuredRoute, readConfig } from './config.js'
import { registerAutoPlan } from './auto-plan.js'
import { PROMPT_SECTION_NAME, SKILL_DESCRIPTION, SKILL_NAME, SKILL_WHEN_TO_USE, promptSectionText, skillContent } from './prompts.js'
import { createThinkTool } from './tool.js'

export const name = 'split-mind'
export const inject = ['tools', 'llm', 'systemPrompt']
export { ConfigSchema as Config }

function routeLabel(config: Config): string {
  const route = configuredRoute(config)
  const model = route.model === '' ? '自动挑选（优先 pro / reasoner）' : route.model
  return `${route.provider}/${model}`
}

export function apply(ctx: Context, rawConfig: Config): void {
  const config = readConfig(rawConfig)
  if (config.thinker.provider.trim() === '') {
    console.log('[split-mind] 未部署：thinker.provider 为空，不注册任何能力')
    return
  }

  const getConfig = (): Config => readConfig(rawConfig)
  const label = routeLabel(config)
  const thinkEnabled = config.thinkTool

  if (config.promptSection) {
    ctx.systemPrompt.section({
      name: PROMPT_SECTION_NAME,
      order: -46,
      // Read live so a composer-bar route change is reflected on the next turn
      // without reloading the plugin.
      text: () => {
        const live = readConfig(rawConfig)
        return live.enabled ? promptSectionText(live, routeLabel(live), live.thinkTool) : ''
      },
    })
  }

  if (thinkEnabled) {
    ctx.tools.register(createThinkTool(ctx, getConfig))
  }

  if (config.skill) {
    ctx.inject(['skills'], (skillsCtx) => {
      skillsCtx.skills.register({
        name: SKILL_NAME,
        description: SKILL_DESCRIPTION,
        whenToUse: SKILL_WHEN_TO_USE,
        content: skillContent(config, label, thinkEnabled),
        source: 'runtime',
      })
    })
  }

  const disposeAutoPlan = registerAutoPlan(ctx, getConfig)
  ctx.effect(() => disposeAutoPlan, 'split-mind: auto plan')

  console.log(
    `[split-mind] ${config.enabled ? '已启用' : '已暂停'}：思考=${label}；自动预判=${config.autoPlan}；`
    + `think 工具=${thinkEnabled ? (config.enabled ? '开' : '开·已暂停') : '关'}；子智能体=${config.applyToSubagents ? '开' : '关'}`,
  )
}
