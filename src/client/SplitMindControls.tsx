/**
 * Linked-mode thinker chip.
 *
 * This row is only shown when `dsh-composer-model-controls` is installed: that
 * companion owns the executor's reasoning-effort chip and the composer ring,
 * while DSH's native model seat owns executor model selection. We add the one
 * route it does not cover — the thinker — in the same composer tool row.
 *
 * Without the companion, the CSS hides this row and the original split-mind
 * dock (`conversation.composer.dock`) stays visible, so nothing changes for
 * existing users.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ModelProviderGroup } from '@deepseek-ai/dsh-api-session-controller/types'
import type { ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client'
import type { ModelDirectoryState } from '@deepseek-ai/dsh-client-ui-model-selection/client'
import type { InjectFace } from '@deepseek-ai/dsh-client-ui-slots'
import { ModelMenu, type MenuCurrent, type MenuSelection } from './ModelMenu.js'
import type { SplitMindControlsInjected, SplitMindSettings, ThinkerSelection } from './types.js'

type ControlsProps = InjectFace<SplitMindControlsInjected>

function findModel(groups: readonly ModelProviderGroup[], current: MenuCurrent | null) {
  if (current === null) return undefined
  for (const group of groups) {
    if (group.id !== current.provider) continue
    return group.models.find(entry => entry.id === current.model)
  }
  return undefined
}

function modelLabel(groups: readonly ModelProviderGroup[], current: MenuCurrent | null, fallback: string): string {
  if (current === null || current.model === '') return fallback
  return findModel(groups, current)?.name ?? current.model
}

function effortLabel(groups: readonly ModelProviderGroup[], current: MenuCurrent | null): string | undefined {
  if (current === null || current.model === '') return undefined
  const model = findModel(groups, current)
  const effort = current.reasoningEffort === undefined || current.reasoningEffort === ''
    ? model?.reasoning?.defaultEffort
    : current.reasoningEffort
  if (effort === undefined || effort === '') return undefined
  return model?.reasoning?.efforts.find(entry => entry.id === effort)?.name ?? effort
}

function ThinkerIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
      <path
        d="M8 1.8l1.25 3.45L12.7 6.5 9.25 7.75 8 11.2 6.75 7.75 3.3 6.5l3.45-1.25L8 1.8Z"
        fill="currentColor"
      />
      <circle cx="12.4" cy="11.9" r="1.15" fill="currentColor" opacity=".7" />
    </svg>
  )
}

function Chevron() {
  return (
    <svg className="sm-chip-chev" viewBox="0 0 12 12" width="12" height="12" aria-hidden>
      <path d="M2.8 4.4 6 7.6l3.2-3.2" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

export function SplitMindControls({
  available,
  useDirectory,
  useSettings,
  saveThinker,
}: ControlsProps) {
  const directory = useDirectory((snapshot: ModelDirectoryState) => snapshot)
  const settings = useSettings((snapshot: ConfigFormSnapshot<SplitMindSettings>) => snapshot)
  const [menu, setMenu] = useState(false)
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [optimistic, setOptimistic] = useState<ThinkerSelection | null>(null)
  const chipRef = useRef<HTMLButtonElement>(null)

  const thinker = settings.value?.thinker
  const effective = optimistic ?? {
    provider: thinker?.provider ?? 'deepseek-official',
    model: thinker?.model ?? '',
    ...(thinker?.reasoningEffort === undefined || thinker.reasoningEffort === '' ? {} : { reasoningEffort: thinker.reasoningEffort }),
  }
  const isAuto = effective.model === ''
  const current = useMemo<MenuCurrent>(() => ({
    provider: effective.provider,
    model: effective.model,
    ...(effective.reasoningEffort === undefined ? {} : { reasoningEffort: effective.reasoningEffort }),
  }), [effective])
  const groups = directory.groups
  const name = isAuto ? '自动挑选' : modelLabel(groups, current, '未配置')
  const effort = isAuto ? undefined : effortLabel(groups, current)

  // The settings form round-trip can take a beat; keep the chip on the chosen
  // route immediately and drop the optimistic copy once the form confirms it.
  useEffect(() => {
    if (optimistic === null) return undefined
    const same = (thinker?.provider ?? 'deepseek-official') === optimistic.provider
      && (thinker?.model ?? '') === optimistic.model
      && (thinker?.reasoningEffort ?? '') === (optimistic.reasoningEffort ?? '')
    if (same) {
      setOptimistic(null)
      return undefined
    }
    const timer = window.setTimeout(() => setOptimistic(null), 4000)
    return () => window.clearTimeout(timer)
  }, [optimistic, thinker])

  const open = useCallback((element: HTMLButtonElement | null): void => {
    if (element === null) return
    if (menu) {
      setMenu(false)
      return
    }
    setMenu(true)
    setAnchor(element.getBoundingClientRect())
    setError(null)
  }, [menu])

  const close = useCallback((): void => {
    setMenu(false)
    chipRef.current?.focus()
  }, [])

  const apply = useCallback(async (selection: MenuSelection): Promise<void> => {
    setBusy(true)
    setError(null)
    setOptimistic({
      provider: selection.provider,
      model: selection.model,
      ...(selection.reasoningEffort === undefined ? {} : { reasoningEffort: selection.reasoningEffort }),
    })
    const result = await saveThinker({
      provider: selection.provider,
      model: selection.model,
      ...(selection.reasoningEffort === undefined ? {} : { reasoningEffort: selection.reasoningEffort }),
    })
    setBusy(false)
    if (!result.ok) {
      setOptimistic(null)
      setError(result.error)
      return
    }
    setMenu(false)
    chipRef.current?.focus()
  }, [saveThinker])

  const applyEffort = useCallback(async (value: string | undefined): Promise<void> => {
    if (current.model === '') return
    setBusy(true)
    setError(null)
    setOptimistic({
      provider: current.provider,
      model: current.model,
      ...(value === undefined ? {} : { reasoningEffort: value }),
    })
    const result = await saveThinker({
      provider: current.provider,
      model: current.model,
      ...(value === undefined ? {} : { reasoningEffort: value }),
    })
    setBusy(false)
    if (!result.ok) {
      setOptimistic(null)
      setError(result.error)
    }
  }, [current, saveThinker])

  if (!available) return null

  return (
    <div className="sm-row sm-row-thinker" role="group" aria-label="分模型思考路由">
      <button
        ref={chipRef}
        type="button"
        className="sm-chip sm-chip-thinker"
        data-open={menu ? 'true' : undefined}
        aria-haspopup="dialog"
        aria-expanded={menu}
        aria-label={`思考模型：${name}${effort === undefined ? '' : `，推理 ${effort}`}`}
        title={settings.status === 'unavailable'
          ? 'split-mind 配置未暴露给当前 profile'
          : `思考模型：${current.provider} / ${isAuto ? '自动挑选' : current.model}${effort === undefined ? '' : ` · ${effort}`}`}
        disabled={busy || settings.status !== 'ready'}
        onMouseDown={event => event.preventDefault()}
        onClick={event => open(event.currentTarget)}
      >
        <span className="sm-chip-icon"><ThinkerIcon /></span>
        <span className="sm-chip-role">思考</span>
        <span className="sm-chip-text">
          {settings.status === 'loading' ? '读取中…' : settings.status === 'unavailable' ? '未接入' : name}
        </span>
        {effort !== undefined && <span className="sm-chip-effort">{effort}</span>}
        <Chevron />
      </button>

      {error !== null && !menu && <span className="sm-error-dot" title={error}>!</span>}

      {menu && anchor !== null && (
        <ModelMenu
          mode="thinker"
          anchor={anchor}
          groups={groups}
          failures={directory.failures}
          status={directory.status}
          current={current}
          autoSelected={isAuto}
          error={error}
          busy={busy}
          onSelect={selection => { void apply(selection) }}
          onEffort={value => { void applyEffort(value) }}
          onClose={close}
        />
      )}
    </div>
  )
}
