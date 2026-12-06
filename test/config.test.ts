import { describe, expect, it } from 'vitest'
import { Config, configuredRoute, readConfig } from '../src/config.js'

const parse = Config as unknown as (value: unknown) => ReturnType<typeof readConfig>

describe('live thinker config', () => {
  it('projects volatile refs back to plain values', () => {
    const parsed = parse({
      thinker: {
        provider: 'fake',
        model: 'fake-think',
        reasoningEffort: 'high',
        maxTokens: 4096,
        timeoutMs: 30000,
      },
    })
    const plain = readConfig(parsed)
    expect(plain.thinker.provider).toBe('fake')
    expect(plain.thinker.model).toBe('fake-think')
    expect(plain.thinker.reasoningEffort).toBe('high')
    expect(plain.thinker.maxTokens).toBe(4096)
    expect(plain.thinker.timeoutMs).toBe(30000)
    expect(configuredRoute(plain)).toEqual({ provider: 'fake', model: 'fake-think', reasoningEffort: 'high' })
  })

  it('keeps plain configs usable in tests and headless callers', () => {
    const plain = readConfig({
      ...parse({}),
      thinker: {
        provider: 'deepseek-official',
        model: '',
        reasoningEffort: '',
        maxTokens: 2048,
        timeoutMs: 120000,
      },
    })
    expect(plain.thinker.provider).toBe('deepseek-official')
    expect(configuredRoute(plain)).toEqual({ provider: 'deepseek-official', model: '' })
  })
})
