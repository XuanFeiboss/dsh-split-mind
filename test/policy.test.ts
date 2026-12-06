import { describe, expect, it } from 'vitest'
import { createUserMessage, createToolResultMessage, type UserMessage } from '@deepseek-ai/dsh-llm'
import type { Config } from '../src/config.js'
import { isComplexRequest, isSubagent, shouldAutoPlan, stripBinaryBlocks } from '../src/policy.js'
import { buildThinkerMessages, truncateForContext } from '../src/thinker.js'

function user(text: string): UserMessage {
  return createUserMessage({ content: [{ type: 'text', text }], source: { kind: 'user' } })
}

function makeConfig(patch: Partial<Config> = {}): Config {
  const base: Config = {
    enabled: true,
    thinker: {
      provider: 'deepseek-official',
      model: '',
      reasoningEffort: '',
      maxTokens: 2048,
      timeoutMs: 120000,
    },
    autoPlan: 'smart',
    autoPlanMinChars: 16,
    applyToSubagents: false,
    thinkTool: true,
    promptSection: true,
    skill: true,
    historyMessages: 60,
    maxToolResultChars: 6000,
    language: 'auto',
    debug: false,
  }
  return {
    ...base,
    ...patch,
    thinker: { ...base.thinker, ...(patch.thinker ?? {}) },
  }
}

const base = makeConfig()

describe('isSubagent', () => {
  it('recognizes subagent depth and origin', () => {
    expect(isSubagent({ options: { subagentDepth: 0 } })).toBe(false)
    expect(isSubagent({ options: { subagentDepth: 1 } })).toBe(true)
    expect(isSubagent({ session: { header: { origin: 'subagent' } } })).toBe(true)
    expect(isSubagent(undefined)).toBe(false)
  })
})

describe('shouldAutoPlan', () => {
  it('only fires on the first step with real user input', () => {
    expect(shouldAutoPlan({ config: base, agent: {}, step: 2, messages: [user('帮我实现一个复杂功能')] })).toBe(false)
    expect(shouldAutoPlan({ config: base, agent: {}, step: 1, messages: [] })).toBe(false)
    expect(shouldAutoPlan({ config: base, agent: {}, step: 1, messages: [user('你好')] })).toBe(false)
    expect(shouldAutoPlan({ config: base, agent: {}, step: 1, messages: [user('帮我实现一个复杂功能')] })).toBe(true)
  })

  it('respects off and subagent defaults', () => {
    const off = makeConfig({ autoPlan: 'off' })
    expect(shouldAutoPlan({ config: off, agent: {}, step: 1, messages: [user('帮我实现一个复杂功能')] })).toBe(false)
    expect(
      shouldAutoPlan({
        config: base,
        agent: { options: { subagentDepth: 1 } },
        step: 1,
        messages: [user('帮我实现一个复杂功能')],
      }),
    ).toBe(false)
    const applyToSub = makeConfig({ applyToSubagents: true })
    expect(
      shouldAutoPlan({
        config: applyToSub,
        agent: { options: { subagentDepth: 1 } },
        step: 1,
        messages: [user('帮我实现一个复杂功能')],
      }),
    ).toBe(true)
  })

  it('skips image-only turns but not text-plus-image', () => {
    const imageOnly = createUserMessage({
      content: [{ type: 'image', attachment: { id: 'a' } } as never],
      source: { kind: 'user' },
    })
    expect(shouldAutoPlan({ config: base, agent: {}, step: 1, messages: [imageOnly] })).toBe(false)
    const withText = createUserMessage({
      content: [{ type: 'text', text: '看看这个截图里的报错，帮我修复一下' }, { type: 'image', attachment: { id: 'a' } } as never],
      source: { kind: 'user' },
    })
    expect(shouldAutoPlan({ config: base, agent: {}, step: 1, messages: [withText] })).toBe(true)
  })
})

describe('isComplexRequest', () => {
  it('uses length or complexity hints', () => {
    expect(isComplexRequest('你好', 16)).toBe(false)
    expect(isComplexRequest('帮我修一下这个 bug', 16)).toBe(true)
    expect(isComplexRequest('请解释一下这个设计为什么这样', 16)).toBe(true)
    expect(isComplexRequest('请解释一下这个设计为什么这样', 100)).toBe(true)
  })
})

describe('stripBinaryBlocks', () => {
  it('replaces image and file blocks with text placeholders', () => {
    const message = createUserMessage({
      content: [
        { type: 'text', text: '看图' },
        { type: 'image', attachment: { id: 'a' } } as never,
        { type: 'file', attachment: { id: 'b' } } as never,
      ],
      source: { kind: 'user' },
    })
    const stripped = stripBinaryBlocks(message)
    expect(stripped.content).toHaveLength(3)
    expect(stripped.content[1]).toMatchObject({ type: 'text', text: expect.stringContaining('图片已省略') })
    expect(stripped.content[2]).toMatchObject({ type: 'text', text: expect.stringContaining('文件已省略') })
  })
})

describe('thinker message shaping', () => {
  const agent = {
    session: {
      deriveMessages: () => [
        { role: 'system', content: [{ type: 'text', text: 'system' }], id: 's', source: { kind: 'system-prompt' } },
        user('第一轮'),
        {
          role: 'assistant',
          content: [
            { type: 'text', text: '查一下' },
            { type: 'tool-call', id: 'c1', name: 'think', arguments: '{}' },
          ],
          id: 'a1',
          source: { kind: 'model', provider: 'p', model: 'm' },
        },
      ],
    },
  } as never

  it('drops system/developer, strips in-flight think and ensures a user tail', () => {
    const messages = buildThinkerMessages({ agent, maxToolResultChars: 100 })
    expect(messages.some(m => m.role === 'system')).toBe(false)
    expect(messages.some(m => m.role === 'assistant' && m.content.some(b => b.type === 'tool-call'))).toBe(false)
    expect(messages[messages.length - 1]?.role).toBe('user')
  })

  it('truncates long tool results', () => {
    const toolAgent = {
      session: {
        deriveMessages: () => [
          user('跑一下'),
          {
            role: 'assistant',
            content: [{ type: 'tool-call', id: 'c1', name: 'bash', arguments: '{}' }],
            id: 'a1',
            source: { kind: 'model', provider: 'p', model: 'm' },
          },
          createToolResultMessage({
            callId: 'c1' as never,
            content: [{ type: 'text', text: 'x'.repeat(500) }],
            isError: false,
          }),
        ],
      },
    } as never
    const messages = buildThinkerMessages({ agent: toolAgent, maxToolResultChars: 100 })
    const toolMessage = messages.find(m => m.role === 'tool')
    expect(toolMessage?.content[0]).toMatchObject({ type: 'text' })
    expect((toolMessage?.content[0] as { text: string }).text.length).toBeLessThanOrEqual(100)
  })

  it('drops only the in-flight think call when parallel tools have results', () => {
    const parallelAgent = {
      session: {
        deriveMessages: () => [
          user('并行跑一下'),
          {
            role: 'assistant',
            content: [
              { type: 'text', text: '同时调用两个工具' },
              { type: 'tool-call', id: 'c-think', name: 'think', arguments: '{}' },
              { type: 'tool-call', id: 'c-bash', name: 'bash', arguments: '{}' },
            ],
            id: 'a2',
            source: { kind: 'model', provider: 'p', model: 'm' },
          },
          createToolResultMessage({
            callId: 'c-bash' as never,
            content: [{ type: 'text', text: 'bash ok' }],
            isError: false,
          }),
        ],
      },
    } as never
    const messages = buildThinkerMessages({ agent: parallelAgent, maxToolResultChars: 1000 })
    const assistant = messages.find(m => m.role === 'assistant')
    expect(assistant?.content.some(b => b.type === 'tool-call' && b.name === 'think')).toBe(false)
    expect(assistant?.content.some(b => b.type === 'tool-call' && b.name === 'bash')).toBe(true)
    expect(messages.filter(m => m.role === 'tool')).toHaveLength(1)
    expect(messages[messages.length - 1]?.role).toBe('user')
  })

  it('context truncation keeps a user tail and drops orphan tool head', () => {
    const messages = [
      user('很早的消息'),
      createToolResultMessage({ callId: 'c1' as never, content: [{ type: 'text', text: 'tool' }], isError: false }),
      user('最近的问题'),
      user('补充'),
      user('再补充'),
      user('最后'),
    ]
    const truncated = truncateForContext(messages, 4)
    expect(truncated.length).toBeGreaterThan(0)
    expect(truncated[0]?.role).toBe('user')
    expect(truncated[truncated.length - 1]?.role).toBe('user')
  })
})
