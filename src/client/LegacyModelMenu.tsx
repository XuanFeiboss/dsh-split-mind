/**
 * Compact Codex-style model menu. One instance selects either the thinker
 * route (written to the plugin config) or the executor route (the session's
 * shared model directory). It portals to the body so the docked composer's
 * overflow cannot clip it.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ModelProviderGroup } from '@deepseek-ai/dsh-api-session-controller/types'

export interface MenuCurrent {
  provider: string
  model: string
  reasoningEffort?: string
}

export interface MenuSelection {
  provider: string
  model: string
  reasoningEffort?: string
}

export interface ModelMenuProps {
  mode: 'thinker' | 'executor'
  anchor: DOMRect
  groups: readonly ModelProviderGroup[]
  failures: readonly { id: string; name: string; message: string }[]
  status: 'idle' | 'loading' | 'ready' | 'selecting' | 'error'
  current: MenuCurrent | null
  autoSelected: boolean
  error: string | null
  busy: boolean
  /** Set false when a dedicated effort trigger owns reasoning strength. */
  showEffort?: boolean
  onSelect(selection: MenuSelection): void
  onClose(): void
}

function modelKey(provider: string, model: string): string {
  return `${provider}\u0000${model}`
}

function badgeText(badge: { text: string | Record<string, string> } | undefined): string | undefined {
  if (badge === undefined) return undefined
  if (typeof badge.text === 'string') return badge.text
  return badge.text.en ?? Object.values(badge.text)[0]
}

export function ModelMenu(props: ModelMenuProps) {
  const { mode, anchor, groups, failures, status, current, autoSelected, error, busy, showEffort = true, onSelect, onClose } = props
  const [query, setQuery] = useState('')
  const menuRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const [viewportTick, setViewportTick] = useState(0)

  const totalModels = groups.reduce((count, group) => count + group.models.length, 0)
  const showSearch = totalModels > 6

  // Keep a fixed portal inside the visual viewport while the page scrolls or resizes.
  useLayoutEffect(() => {
    const bump = (): void => setViewportTick(value => value + 1)
    window.addEventListener('resize', bump)
    window.addEventListener('scroll', bump, true)
    return () => {
      window.removeEventListener('resize', bump)
      window.removeEventListener('scroll', bump, true)
    }
  }, [])

  // Escape and outside-pointer closure; trigger clicks are left to the trigger itself.
  useEffect(() => {
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (menuRef.current?.contains(target) === true) return
      if (target instanceof Element && target.closest('.split-mind-trigger') !== null) return
      onClose()
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  useEffect(() => {
    if (showSearch) searchRef.current?.focus()
    else menuRef.current?.focus()
  }, [showSearch])

  const currentModel = useMemo(() => {
    if (current === null) return undefined
    for (const group of groups) {
      if (group.id !== current.provider) continue
      const found = group.models.find(model => model.id === current.model)
      if (found !== undefined) return found
    }
    return undefined
  }, [groups, current])

  const efforts = currentModel?.reasoning?.efforts ?? []

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (needle === '') return groups
    return groups
      .map(group => ({
        ...group,
        models: group.models.filter(model =>
          model.name.toLowerCase().includes(needle) || model.id.toLowerCase().includes(needle)),
      }))
      .filter(group => group.models.length > 0)
  }, [groups, query])

  const hasResults = filtered.some(group => group.models.length > 0)

  const width = Math.max(240, Math.min(360, (typeof window === 'undefined' ? 360 : window.innerWidth) - 20))
  const gap = 6
  const below = typeof window === 'undefined' ? 300 : window.innerHeight - anchor.bottom
  const above = typeof window === 'undefined' ? 300 : anchor.top
  const openAbove = below < 300 && above > below
  const maxHeight = Math.max(140, Math.min(380, (openAbove ? above : below) - 12))
  const left = typeof window === 'undefined'
    ? 12
    : Math.max(10, Math.min(anchor.left, window.innerWidth - width - 10))
  const style = {
    left,
    width,
    maxHeight,
    ...(openAbove
      ? { bottom: window.innerHeight - anchor.top + gap }
      : { top: anchor.bottom + gap }),
  } as const

  const selectModel = (provider: string, model: string): void => {
    onSelect({ provider, model })
  }

  const selectEffort = (effort: string | undefined): void => {
    if (current === null) return
    onSelect({
      provider: current.provider,
      model: current.model,
      ...(effort === undefined ? {} : { reasoningEffort: effort }),
    })
  }

  const onMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const options = [...(menuRef.current?.querySelectorAll<HTMLElement>('[data-sm-option="true"]:not(:disabled)') ?? [])]
    if (options.length === 0) return
    event.preventDefault()
    const active = document.activeElement
    const index = options.findIndex(option => option === active)
    const next = event.key === 'ArrowDown'
      ? options[(index + 1 + options.length) % options.length]
      : options[(index - 1 + options.length) % options.length]
    next?.focus()
  }

  const title = mode === 'thinker' ? '思考模型' : '执行模型'
  const subtitle = mode === 'thinker' ? '写入 split-mind 配置，下一轮生效' : '切换当前会话的执行模型'

  return createPortal(
    <div
      ref={menuRef}
      className="split-mind-menu"
      style={style}
      role="dialog"
      aria-label={title}
      tabIndex={-1}
      onKeyDown={onMenuKeyDown}
      data-viewport-tick={viewportTick}
    >
      <div className="split-mind-menu-head">
        <span className="split-mind-menu-title">{title}</span>
        <span className="split-mind-menu-sub">{subtitle}</span>
      </div>
      {showSearch && (
        <input
          ref={searchRef}
          className="split-mind-search"
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="搜索模型…"
          aria-label="搜索模型"
        />
      )}
      {error !== null && <div className="split-mind-menu-error" role="alert">{error}</div>}
      {showEffort && efforts.length > 0 && (
        <div className="split-mind-efforts">
          <span className="split-mind-efforts-label">推理</span>
          <button
            type="button"
            className="split-mind-chip"
            data-selected={current?.reasoningEffort === undefined ? 'true' : undefined}
            disabled={busy}
            onClick={() => selectEffort(undefined)}
          >
            默认
          </button>
          {efforts.map(effort => (
            <button
              key={effort.id}
              type="button"
              className="split-mind-chip"
              data-selected={current?.reasoningEffort === effort.id ? 'true' : undefined}
              disabled={busy}
              title={effort.description}
              onClick={() => selectEffort(effort.id)}
            >
              {effort.name}
            </button>
          ))}
        </div>
      )}
      <div className="split-mind-scroll">
        {mode === 'thinker' && query.trim() === '' && (
          <button
            type="button"
            className="split-mind-option"
            data-sm-option="true"
            data-selected={autoSelected ? 'true' : undefined}
            disabled={busy}
            onClick={() => onSelect({ provider: current?.provider ?? groups[0]?.id ?? 'deepseek-official', model: '' })}
          >
            <span className="split-mind-option-name">自动挑选</span>
            <span className="split-mind-option-desc">优先 pro / reasoner，找不到回退执行模型</span>
            {autoSelected && <span className="split-mind-check">✓</span>}
          </button>
        )}
        {status === 'loading' && groups.length === 0 && (
          <div className="split-mind-status"><span className="split-mind-loading" />加载模型目录…</div>
        )}
        {filtered.map(group => (
          <div key={group.id}>
            <div className="split-mind-group">{group.name}</div>
            {group.models.map(model => {
              const selected = current !== null && current.provider === group.id && current.model === model.id
              return (
                <button
                  key={modelKey(group.id, model.id)}
                  type="button"
                  className="split-mind-option"
                  data-sm-option="true"
                  data-selected={selected ? 'true' : undefined}
                  disabled={busy}
                  title={model.description}
                  onClick={() => selectModel(group.id, model.id)}
                >
                  <span className="split-mind-option-name">{model.name}</span>
                  {badgeText(model.badge) !== undefined && <span className="split-mind-badge">{badgeText(model.badge)}</span>}
                  {selected && <span className="split-mind-check">✓</span>}
                </button>
              )
            })}
          </div>
        ))}
        {status !== 'loading' && !hasResults && query.trim() !== '' && (
          <div className="split-mind-status">没有匹配的模型</div>
        )}
        {status === 'error' && groups.length === 0 && (
          <div className="split-mind-status">模型目录加载失败，请稍后重试。</div>
        )}
        {failures.length > 0 && (
          <div className="split-mind-status">
            {failures.map(failure => `${failure.name}：${failure.message}`).join('\n')}
          </div>
        )}
        {busy && <div className="split-mind-status"><span className="split-mind-loading" />正在应用…</div>}
      </div>
    </div>,
    document.body,
  )
}
