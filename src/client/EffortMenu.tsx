/**
 * Dedicated reasoning-strength popover. Each role gets its own trigger, so the
 * model picker and the effort picker are separate actions instead of hiding
 * effort inside the model menu.
 */

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ModelReasoningEffort } from '@deepseek-ai/dsh-api-session-controller/types'
import { toneFor } from './ModelMenu.js'

export interface EffortMenuProps {
  anchor: DOMRect
  title: string
  modelName: string
  efforts: readonly ModelReasoningEffort[]
  /** Explicit effort, or undefined when the model default is in use. */
  current: string | undefined
  defaultEffort?: string
  busy: boolean
  error: string | null
  onPick(effort: string | undefined): void
  onClose(): void
}

const WIDTH = 214

export function EffortMenu(props: EffortMenuProps) {
  const { anchor, title, modelName, efforts, current, defaultEffort, busy, error, onPick, onClose } = props
  const menuRef = useRef<HTMLDivElement>(null)
  const [tick, setTick] = useState(0)

  useLayoutEffect(() => {
    const bump = (): void => setTick(value => value + 1)
    window.addEventListener('resize', bump)
    window.addEventListener('scroll', bump, true)
    return () => {
      window.removeEventListener('resize', bump)
      window.removeEventListener('scroll', bump, true)
    }
  }, [])

  useEffect(() => {
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (menuRef.current?.contains(target) === true) return
      if (target instanceof Element && target.closest('.sm-effort-trigger') !== null) return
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

  const left = Math.max(8, Math.min(anchor.left, window.innerWidth - WIDTH - 8))
  const bottom = Math.max(8, window.innerHeight - anchor.top + 6)
  const defaultName = defaultEffort === undefined
    ? '模型默认'
    : efforts.find(entry => entry.id === defaultEffort)?.name ?? defaultEffort
  const explicit = current !== undefined && current !== ''

  return createPortal(
    <div
      ref={menuRef}
      className="sm-menu sm-effort-menu"
      role="dialog"
      aria-label={title}
      data-tick={tick}
      style={{ left, bottom, width: WIDTH }}
    >
      <div className="sm-effort-menu-head">
        <div className="sm-effort-menu-title">{title}</div>
        <div className="sm-effort-menu-model" title={modelName}>{modelName}</div>
      </div>
      <div className="sm-effort-menu-sub">只影响当前角色的推理档位</div>

      <button
        type="button"
        className="sm-effort-option"
        data-selected={!explicit ? 'true' : undefined}
        disabled={busy}
        onClick={() => onPick(undefined)}
      >
        <span className="sm-effort-dot" data-neutral="true" />
        <span className="sm-effort-option-text">
          <span className="sm-effort-option-name">默认</span>
          <span className="sm-effort-option-desc">{defaultName}</span>
        </span>
        {!explicit && <span className="sm-effort-check">✓</span>}
      </button>

      {efforts.map((effort, index) => {
        const selected = explicit && current === effort.id
        return (
          <button
            key={effort.id}
            type="button"
            className="sm-effort-option"
            data-selected={selected ? 'true' : undefined}
            disabled={busy}
            title={effort.description}
            onClick={() => onPick(effort.id)}
          >
            <span className="sm-effort-dot" style={{ background: toneFor(effort, index, efforts) }} />
            <span className="sm-effort-option-text">
              <span className="sm-effort-option-name">{effort.name}</span>
              {effort.description !== undefined && <span className="sm-effort-option-desc">{effort.description}</span>}
            </span>
            {selected && <span className="sm-effort-check">✓</span>}
          </button>
        )
      })}

      {efforts.length === 0 && <div className="sm-effort-empty">该模型没有可选推理档位</div>}
      {busy && <div className="sm-effort-status">正在应用…</div>}
      {error !== null && <div className="sm-effort-error" title={error}>{error}</div>}
    </div>,
    document.body,
  )
}
