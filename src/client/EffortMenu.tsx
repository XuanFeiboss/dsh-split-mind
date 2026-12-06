/**
 * Dedicated reasoning-strength popover. Each role gets its own trigger, so the
 * model picker and the effort picker are separate actions instead of hiding
 * effort inside the model menu.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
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
  /** Linked mode keeps only the draggable track; fallback keeps the list. */
  sliderOnly?: boolean
  onPick(effort: string | undefined): void
  onClose(): void
}

const WIDTH = 214

export function EffortMenu(props: EffortMenuProps) {
  const { anchor, title, modelName, efforts, current, defaultEffort, busy, error, sliderOnly = false, onPick, onClose } = props
  const menuRef = useRef<HTMLDivElement>(null)
  const sliderRef = useRef<HTMLDivElement>(null)
  const dragIndexRef = useRef(0)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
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
  const confirmedIndex = useMemo(() => {
    if (efforts.length === 0) return 0
    const wanted = explicit ? current : defaultEffort
    const index = efforts.findIndex(entry => entry.id === wanted)
    return index < 0 ? 0 : index
  }, [current, defaultEffort, efforts, explicit])
  const shownIndex = dragIndex ?? confirmedIndex
  const shownEffort = efforts[shownIndex]
  const percent = efforts.length <= 1 ? 0 : (shownIndex / (efforts.length - 1)) * 100
  const shownTone = shownEffort === undefined ? undefined : toneFor(shownEffort, shownIndex, efforts)

  const indexFromClientX = (clientX: number): number => {
    const rect = sliderRef.current?.getBoundingClientRect()
    if (rect === undefined || rect.width === 0) return 0
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    return Math.round(ratio * Math.max(0, efforts.length - 1))
  }

  const commitIndex = (index: number): void => {
    if (busy) return
    const effort = efforts[index]
    if (effort !== undefined) onPick(effort.id)
  }

  const onSliderPointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (busy || efforts.length === 0 || event.button !== 0) return
    event.preventDefault()
    const index = indexFromClientX(event.clientX)
    dragIndexRef.current = index
    setDragIndex(index)
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  const onSliderPointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (dragIndex === null || efforts.length === 0) return
    const index = indexFromClientX(event.clientX)
    dragIndexRef.current = index
    setDragIndex(index)
  }

  const onSliderPointerUp = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (dragIndex === null) return
    setDragIndex(null)
    event.currentTarget.releasePointerCapture?.(event.pointerId)
    commitIndex(dragIndexRef.current)
  }

  const onSliderKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (efforts.length === 0 || busy) return
    let next = shownIndex
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = Math.max(0, shownIndex - 1)
    else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = Math.min(efforts.length - 1, shownIndex + 1)
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = efforts.length - 1
    else return
    event.preventDefault()
    dragIndexRef.current = next
    setDragIndex(next)
    commitIndex(next)
  }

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

      {efforts.length > 0 && (
        <div
          className="sm-effort sm-effort-menu-slider"
          style={shownTone === undefined ? undefined : { '--sm-tone': shownTone, '--sm-halo': `color-mix(in srgb, ${shownTone} 28%, transparent)` } as React.CSSProperties}
        >
          <div className="sm-effort-head">
            <span className="sm-effort-label">推理强度</span>
            <span className="sm-effort-current">{shownEffort?.name ?? '默认'}</span>
          </div>
          <div
            ref={sliderRef}
            className="sm-slider"
            role="slider"
            tabIndex={0}
            aria-label={`${title}推理强度`}
            aria-valuemin={0}
            aria-valuemax={Math.max(0, efforts.length - 1)}
            aria-valuenow={shownIndex}
            aria-valuetext={shownEffort?.name ?? ''}
            data-dragging={dragIndex !== null ? 'true' : undefined}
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

      {!sliderOnly && (
        <>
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
        </>
      )}

      {efforts.length === 0 && <div className="sm-effort-empty">该模型没有可选推理档位</div>}
      {busy && <div className="sm-effort-status">正在应用…</div>}
      {error !== null && <div className="sm-effort-error" title={error}>{error}</div>}
    </div>,
    document.body,
  )
}
