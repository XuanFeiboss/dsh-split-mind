/**
 * Codex-style popover used by both split-mind chips.
 *
 * The panel keeps one visual language for the thinker route (plugin config)
 * and the executor route (the session's shared model directory): a dark/quiet
 * surface, a compact header, an optional reasoning-effort slider, and a
 * provider-grouped model list. The slider is the same interaction model as
 * dsh-composer-model-controls: press/drag snaps to the nearest catalog stop,
 * the fill and knob glow take the stop tone, and the choice commits on release.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import type {
  ModelCatalogModel,
  ModelProviderGroup,
  ModelReasoningEffort,
} from '@deepseek-ai/dsh-api-session-controller/types'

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
  onEffort(effort: string | undefined): void
  onClose(): void
}

const NEUTRAL = '#5b6270'
const GREEN = '#2e9b62'
const BLUE = '#4f7cff'
const ORANGE = '#f28c28'

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function rgba(hex: string, alpha: number): string {
  const value = Number.parseInt(hex.slice(1), 16)
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`
}

function mix(a: string, b: string, t: number): string {
  const av = Number.parseInt(a.slice(1), 16)
  const bv = Number.parseInt(b.slice(1), 16)
  const channel = (shift: number): number => {
    const left = (av >> shift) & 255
    const right = (bv >> shift) & 255
    return Math.round(left + (right - left) * t)
  }
  return `#${[channel(16), channel(8), channel(0)].map(value => value.toString(16).padStart(2, '0')).join('')}`
}

function effortKey(effort: ModelReasoningEffort): string {
  return `${effort.id} ${effort.name}`.toLowerCase()
}

/** Tone for one effort stop; semantic names win, custom stops interpolate. */
export function toneFor(effort: ModelReasoningEffort, index: number, all: readonly ModelReasoningEffort[]): string {
  const key = effortKey(effort)
  if (/(off|none|关闭|关)/.test(key)) return NEUTRAL
  if (/(max|最高|极)/.test(key)) return ORANGE
  if (/(high|高)/.test(key)) return BLUE
  if (/(low|低)/.test(key)) return GREEN
  if (/(medium|mid|中)/.test(key)) return mix(GREEN, BLUE, 0.55)
  const visible = all.filter(entry => !/(off|none|关闭|关)/.test(effortKey(entry)))
  const position = visible.findIndex(entry => entry.id === effort.id)
  const total = visible.length
  if (total <= 1 || position < 0) return BLUE
  const ratio = position / (total - 1)
  return ratio < 0.5 ? mix(GREEN, BLUE, ratio * 2) : mix(BLUE, ORANGE, (ratio - 0.5) * 2)
}

function modelKey(provider: string, model: string): string {
  return `${provider}\u0000${model}`
}

function badgeText(badge: { text: string | Record<string, string> } | undefined): string | undefined {
  if (badge === undefined) return undefined
  if (typeof badge.text === 'string') return badge.text
  return badge.text.en ?? Object.values(badge.text)[0]
}

function findModel(groups: readonly ModelProviderGroup[], current: MenuCurrent | null): ModelCatalogModel | undefined {
  if (current === null) return undefined
  for (const group of groups) {
    if (group.id !== current.provider) continue
    return group.models.find(model => model.id === current.model)
  }
  return undefined
}

export function ModelMenu(props: ModelMenuProps) {
  const {
    mode, anchor, groups, failures, status, current, autoSelected, error, busy, showEffort = true, onSelect, onEffort, onClose,
  } = props
  const [query, setQuery] = useState('')
  const [pendingEffort, setPendingEffort] = useState<string | null | undefined>(undefined)
  const [dragging, setDragging] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const sliderRef = useRef<HTMLDivElement>(null)
  const dragIndexRef = useRef(0)
  const [viewportTick, setViewportTick] = useState(0)

  const totalModels = groups.reduce((count, group) => count + group.models.length, 0)
  const showSearch = totalModels > 6
  const currentModel = useMemo(() => findModel(groups, current), [groups, current])
  const efforts = currentModel?.reasoning?.efforts ?? []
  const defaultEffort = currentModel?.reasoning?.defaultEffort
  const auto = mode === 'thinker' && autoSelected

  const confirmedEffort = current?.reasoningEffort === undefined || current.reasoningEffort === ''
    ? defaultEffort
    : current.reasoningEffort
  const shownEffort = pendingEffort !== undefined ? pendingEffort : confirmedEffort
  const shownIndex = Math.max(0, efforts.findIndex(effort => effort.id === shownEffort))
  const shownTone = efforts.length === 0
    ? BLUE
    : toneFor(efforts[shownIndex] ?? efforts[0]!, shownIndex, efforts)
  const percent = efforts.length <= 1 ? 0 : (shownIndex / (efforts.length - 1)) * 100
  const isDefault = pendingEffort !== undefined
    ? pendingEffort === null
    : current?.reasoningEffort === undefined || current.reasoningEffort === ''

  // Keep the fixed portal inside the visual viewport while the page scrolls.
  useLayoutEffect(() => {
    const bump = (): void => setViewportTick(value => value + 1)
    window.addEventListener('resize', bump)
    window.addEventListener('scroll', bump, true)
    return () => {
      window.removeEventListener('resize', bump)
      window.removeEventListener('scroll', bump, true)
    }
  }, [])

  // Clear an optimistic stop once the shared state confirms it (or after a
  // short safety window if the host refused/ignored the write). Compare with
  // the confirmed value, never with `shownEffort` — that one already echoes
  // `pendingEffort` and would clear itself immediately.
  useEffect(() => {
    if (pendingEffort === undefined) return undefined
    const confirmed = pendingEffort === null
      ? confirmedEffort === defaultEffort
      : confirmedEffort === pendingEffort
    if (confirmed) {
      setPendingEffort(undefined)
      return undefined
    }
    const timer = window.setTimeout(() => setPendingEffort(undefined), 2500)
    return () => window.clearTimeout(timer)
  }, [pendingEffort, confirmedEffort, defaultEffort])

  // Escape and outside-pointer closure; chip clicks are left to the chip.
  useEffect(() => {
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (menuRef.current?.contains(target) === true) return
      if (target instanceof Element && target.closest('.sm-chip') !== null) return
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
  const width = Math.max(260, Math.min(340, (typeof window === 'undefined' ? 340 : window.innerWidth) - 20))
  const gap = 8
  const below = typeof window === 'undefined' ? 300 : window.innerHeight - anchor.bottom
  const above = typeof window === 'undefined' ? 300 : anchor.top
  const openAbove = below < 300 && above > below
  const maxHeight = Math.max(170, Math.min(430, (openAbove ? above : below) - 12))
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

  const title = mode === 'thinker' ? '思考模型' : '执行模型'
  const subtitle = mode === 'thinker' ? '写入 split-mind 配置 · 下一轮生效' : '切换当前会话的执行模型'
  const valueLabel = auto ? '自动挑选' : currentModel?.name ?? current?.model ?? '未选择'

  const selectModel = (provider: string, model: string): void => {
    setPendingEffort(undefined)
    onSelect({ provider, model })
  }

  const commitEffort = (index: number): void => {
    const effort = efforts[index]
    if (effort === undefined || busy) return
    setPendingEffort(effort.id)
    onEffort(effort.id)
  }

  const commitDefault = (): void => {
    if (busy) return
    setPendingEffort(null)
    onEffort(undefined)
  }

  const indexFromClientX = (clientX: number): number => {
    const rect = sliderRef.current?.getBoundingClientRect()
    if (rect === undefined || rect.width === 0) return 0
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1)
    return Math.round(ratio * Math.max(0, efforts.length - 1))
  }

  const onSliderPointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (busy || efforts.length === 0 || event.button !== 0) return
    event.preventDefault()
    const index = indexFromClientX(event.clientX)
    dragIndexRef.current = index
    setDragging(true)
    setPendingEffort(efforts[index]!.id)
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  const onSliderPointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (!dragging || efforts.length === 0) return
    const index = indexFromClientX(event.clientX)
    dragIndexRef.current = index
    setPendingEffort(efforts[index]!.id)
  }

  const onSliderPointerUp = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (!dragging) return
    setDragging(false)
    event.currentTarget.releasePointerCapture?.(event.pointerId)
    commitEffort(dragIndexRef.current)
  }

  const onSliderKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (efforts.length === 0 || busy) return
    let next = shownIndex
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = clamp(shownIndex - 1, 0, efforts.length - 1)
    else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = clamp(shownIndex + 1, 0, efforts.length - 1)
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = efforts.length - 1
    else return
    event.preventDefault()
    dragIndexRef.current = next
    setPendingEffort(efforts[next]!.id)
    commitEffort(next)
  }

  const onMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    if (event.target instanceof HTMLInputElement && event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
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

  return createPortal(
    <div
      ref={menuRef}
      className="sm-menu"
      style={style}
      role="dialog"
      aria-label={title}
      tabIndex={-1}
      onKeyDown={onMenuKeyDown}
      data-viewport-tick={viewportTick}
    >
      <div className="sm-menu-head">
        <div className="sm-menu-heading">
          <span className="sm-menu-title">{title}</span>
          <span className="sm-menu-sub">{subtitle}</span>
        </div>
        <span className="sm-menu-value" title={valueLabel}>{valueLabel}</span>
      </div>

      {showEffort && efforts.length > 0 && !auto && (
        <div className="sm-effort">
          <div className="sm-effort-head">
            <span className="sm-effort-label">推理强度</span>
            <button
              type="button"
              className="sm-default"
              data-active={isDefault ? 'true' : undefined}
              disabled={busy}
              onClick={commitDefault}
            >
              默认
            </button>
          </div>
          <div
            ref={sliderRef}
            className="sm-slider"
            style={{ '--sm-tone': shownTone, '--sm-halo': rgba(shownTone, 0.28) } as React.CSSProperties}
            role="slider"
            tabIndex={0}
            aria-label="推理强度"
            aria-valuemin={0}
            aria-valuemax={Math.max(0, efforts.length - 1)}
            aria-valuenow={shownIndex}
            aria-valuetext={efforts[shownIndex]?.name ?? ''}
            data-dragging={dragging ? 'true' : undefined}
            onPointerDown={onSliderPointerDown}
            onPointerMove={onSliderPointerMove}
            onPointerUp={onSliderPointerUp}
            onPointerCancel={onSliderPointerUp}
            onKeyDown={onSliderKeyDown}
          >
            <div className="sm-track">
              <div className="sm-fill" style={{ width: `calc(${percent}% + 8px)` }} />
            </div>
            <div className="sm-knob" style={{ left: `${percent}%` }} />
            {efforts.map((effort, index) => (
              <span
                key={effort.id}
                className="sm-stop-label"
                style={{ left: `${efforts.length <= 1 ? 0 : (index / (efforts.length - 1)) * 100}%` }}
                data-first={index === 0 ? 'true' : undefined}
                data-last={index === efforts.length - 1 ? 'true' : undefined}
              >
                {effort.name}
              </span>
            ))}
          </div>
        </div>
      )}

      {showEffort && !auto && efforts.length === 0 && currentModel !== undefined && (
        <div className="sm-no-effort">该模型未声明推理档位</div>
      )}

      {showSearch && (
        <input
          ref={searchRef}
          className="sm-search"
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="搜索模型…"
          aria-label="搜索模型"
        />
      )}

      {error !== null && <div className="sm-menu-error" role="alert">{error}</div>}

      <div className="sm-scroll">
        {mode === 'thinker' && query.trim() === '' && (
          <button
            type="button"
            className="sm-option"
            data-sm-option="true"
            data-selected={autoSelected ? 'true' : undefined}
            disabled={busy}
            onClick={() => onSelect({ provider: current?.provider ?? groups[0]?.id ?? 'deepseek-official', model: '' })}
          >
            <span className="sm-option-main">
              <span className="sm-option-name">自动挑选</span>
              <span className="sm-option-desc">优先 pro / reasoner，找不到回退执行模型</span>
            </span>
            {autoSelected && <span className="sm-check">✓</span>}
          </button>
        )}
        {status === 'loading' && groups.length === 0 && (
          <div className="sm-status"><span className="sm-loading" />加载模型目录…</div>
        )}
        {filtered.map(group => (
          <div key={group.id}>
            <div className="sm-group">{group.name}</div>
            {group.models.map(model => {
              const selected = current !== null && current.provider === group.id && current.model === model.id
              return (
                <button
                  key={modelKey(group.id, model.id)}
                  type="button"
                  className="sm-option"
                  data-sm-option="true"
                  data-selected={selected ? 'true' : undefined}
                  disabled={busy}
                  title={model.description}
                  onClick={() => selectModel(group.id, model.id)}
                >
                  <span className="sm-option-main">
                    <span className="sm-option-name">{model.name}</span>
                    {model.description !== undefined && <span className="sm-option-desc">{model.description}</span>}
                  </span>
                  {badgeText(model.badge) !== undefined && <span className="sm-badge">{badgeText(model.badge)}</span>}
                  {selected && <span className="sm-check">✓</span>}
                </button>
              )
            })}
          </div>
        ))}
        {status !== 'loading' && !hasResults && query.trim() !== '' && (
          <div className="sm-status">没有匹配的模型</div>
        )}
        {status === 'error' && groups.length === 0 && (
          <div className="sm-status">模型目录加载失败，请稍后重试。</div>
        )}
        {failures.length > 0 && (
          <div className="sm-status">
            {failures.map(failure => `${failure.name}：${failure.message}`).join('\n')}
          </div>
        )}
        {busy && <div className="sm-status"><span className="sm-loading" />正在应用…</div>}
      </div>
    </div>,
    document.body,
  )
}
