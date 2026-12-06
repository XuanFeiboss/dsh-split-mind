/**
 * 插件配置：思考模型路由、自动预判策略与上下文预算。
 *
 * 所有会影响部署行为的参数都放在这里，cordis.patch.yml 的插件行可以覆盖；
 * 默认值只负责让插件在官方 DeepSeek 路由上开箱可用。
 */

import z from '@deepseek-ai/schemastery'
import type { Volatile } from '@deepseek-ai/cosmokit'

/** 思考模型路由；model 留空时在运行时自动挑选。 */
export interface ThinkerRoute {
  /** provider 路由名（ctx.llm 的已注册适配器路由）。 */
  provider: string
  /** 模型 id；留空表示自动：优先 pro / reasoner，找不到则回退执行模型。 */
  model: string
  /** 适配器拥有的推理档位 id；留空走模型默认档。 */
  reasoningEffort: string
  /** 单次思考调用的最大输出 token。 */
  maxTokens: number
  /** 单次思考调用的墙钟超时（毫秒）。 */
  timeoutMs: number
}

export interface Config {
  /** 总开关：关闭后暂停 think 工具、自动预判与提示段，可在 Web UI 实时切换。 */
  enabled: boolean
  thinker: ThinkerRoute
  /** 自动预判：off 关闭；smart 只对复杂请求；always 每个用户轮次都预判。 */
  autoPlan: 'off' | 'smart' | 'always'
  /** smart 模式下，短于该字符数的请求不触发自动预判（除非命中复杂关键词）。 */
  autoPlanMinChars: number
  /** 是否也作用于子智能体（默认只服务主 Agent）。 */
  applyToSubagents: boolean
  /** 是否注册 think 工具。 */
  thinkTool: boolean
  /** 是否注册常驻系统提示段。 */
  promptSection: boolean
  /** 是否注册 split-mind 技能。 */
  skill: boolean
  /** 上下文溢出时保留的尾部消息条数。 */
  historyMessages: number
  /** 发给思考模型的工具结果单条最大字符数（0 表示不截断）。 */
  maxToolResultChars: number
  /** 思考输出语言；auto 跟随用户最新消息。 */
  language: 'auto' | 'zh' | 'en'
  /** 输出诊断日志（只记录长度与耗时，不记录正文）。 */
  debug: boolean
}

export const Config = z.object({
  enabled: z.boolean().default(true).description('总开关：关闭后暂停 think 工具、自动预判与提示段（UI 开关可实时切换）').volatile(),
  thinker: z.object({
    provider: z.string().default('deepseek-official').description('思考模型所在的 provider 路由名').volatile(),
    model: z.string().default('').description('思考模型 id；留空自动挑选 pro / reasoner，找不到则回退执行模型').volatile(),
    reasoningEffort: z.string().default('').description('思考模型推理档位（如 high、max）；留空走模型默认').volatile(),
    maxTokens: z.number().default(2048).min(128).max(128000).description('单次思考调用的最大输出 token').volatile(),
    timeoutMs: z.number().default(120000).min(5000).max(600000).description('单次思考调用的超时（毫秒）').volatile(),
  }).default({
    provider: 'deepseek-official',
    model: '',
    reasoningEffort: '',
    maxTokens: 2048,
    timeoutMs: 120000,
  }),
  autoPlan: z.union(['off', 'smart', 'always']).default('smart').description('自动预判：smart 只对复杂请求，always 每轮都预判，off 关闭'),
  autoPlanMinChars: z.number().default(16).min(2).max(1000).description('smart 模式下触发预判的最短字符数（复杂关键词不受限）'),
  applyToSubagents: z.boolean().default(false).description('是否也作用于子智能体；默认只服务主 Agent'),
  thinkTool: z.boolean().default(true).description('注册 think 工具，允许执行模型按需咨询思考模型'),
  promptSection: z.boolean().default(true).description('注册常驻系统提示段，说明思考/执行分工'),
  skill: z.boolean().default(true).description('注册 split-mind 技能（按需加载的详细使用说明）'),
  historyMessages: z.number().default(60).min(4).max(500).description('上下文溢出时保留的尾部消息条数'),
  maxToolResultChars: z.number().default(6000).min(0).max(200000).description('发给思考模型的单条工具结果最大字符数；0 不截断'),
  language: z.union(['auto', 'zh', 'en']).default('auto').description('思考输出语言；auto 跟随用户最新消息'),
  debug: z.boolean().default(false).description('输出诊断日志（只记录长度与耗时，不记录正文）'),
}) as unknown as z<Config>

export interface ArmedRoute {
  readonly provider: string
  readonly model: string
  readonly reasoningEffort?: string
  readonly maxTokens: number
  readonly timeoutMs: number
}

/** 配置是否足以武装：provider 非空且总开关打开。model 可以留空自动解析。 */
export function isArmed(config: Config): boolean {
  return config.enabled && config.thinker.provider.trim() !== ''
}

/** 配置里显式给出的思考路由；model 为空时返回 undefined 的 model 交给运行时解析。 */
export function configuredRoute(config: Config): { provider: string; model: string; reasoningEffort?: string } {
  const provider = config.thinker.provider.trim()
  const model = config.thinker.model.trim()
  const effort = config.thinker.reasoningEffort.trim()
  return {
    provider,
    model,
    ...(effort === '' ? {} : { reasoningEffort: effort }),
  }
}

/** 把自动挑选/回退后的路由补齐成一次可调用的武装路由。 */
export function armedRoute(config: Config, resolved: { provider: string; model: string; reasoningEffort?: string }): ArmedRoute {
  return {
    provider: resolved.provider,
    model: resolved.model,
    ...(resolved.reasoningEffort === undefined || resolved.reasoningEffort === ''
      ? {}
      : { reasoningEffort: resolved.reasoningEffort }),
    maxTokens: config.thinker.maxTokens,
    timeoutMs: config.thinker.timeoutMs,
  }
}


/**
 * Project the live config into plain values.
 *
 * The five thinker fields are `volatile()` refs so the composer bar can edit
 * them through the settings form; their `.get()` snapshot is what the request
 * path should use. Plain configs (tests, headless callers) pass through.
 */
export function readConfig(config: Config): Config {
  const raw = (config as unknown as { thinker?: Partial<Record<keyof ThinkerRoute, unknown>> }).thinker
  if (raw === undefined) return config
  const unwrap = <T>(value: unknown, fallback: T): T => {
    if (value !== null && typeof value === 'object' && typeof (value as Volatile<T>).get === 'function') {
      return ((value as Volatile<T>).get() as T | undefined) ?? fallback
    }
    return (value as T | undefined) ?? fallback
  }
  const enabledRaw = (config as unknown as { enabled?: unknown }).enabled
  return {
    ...config,
    enabled: unwrap(enabledRaw, true),
    thinker: {
      provider: unwrap(raw.provider, 'deepseek-official'),
      model: unwrap(raw.model, ''),
      reasoningEffort: unwrap(raw.reasoningEffort, ''),
      maxTokens: unwrap(raw.maxTokens, 2048),
      timeoutMs: unwrap(raw.timeoutMs, 120000),
    },
  }
}
