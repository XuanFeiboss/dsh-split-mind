/**
 * Linked-mode thinker controls.
 *
 * Shown only when `dsh-composer-model-controls` is installed: the companion
 * owns the executor effort chip and the composer ring, DSH's native model seat
 * owns executor model selection, and this row adds the missing half — a master
 * switch, the thinker model, and a dedicated thinker strength button.
 *
 * Without the companion the CSS hides this row and the original split-mind
 * dock (`conversation.composer.dock`) stays visible with both roles.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ModelProviderGroup } from '@deepseek-ai/dsh-api-session-controller/types'
import type { ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client'
import type { ModelDirectoryState } from '@deepseek-ai/dsh-client-ui-model-selection/client'
import type { InjectFace } from '@deepseek-ai/dsh-client-ui-slots'
import { ModelMenu, type MenuCurrent, type MenuSelection, toneFor } from './ModelMenu.js'
import { EffortMenu } from './EffortMenu.js'
import { PowerSwitch } from './PowerSwitch.js'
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
  saveEnabled,
}: ControlsProps) {
  const directory = useDirectory((snapshot: ModelDirectoryState) => snapshot)
  const settings = useSettings((snapshot: ConfigFormSnapshot<SplitMindSettings>) => snapshot)
  const [menu, setMenu] = useState(false)
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  const [effortMenu, setEffortMenu] = useState(false)
  const [effortAnchor, setEffortAnchor] = useState<DOMRect | null>(null)
  const [busy, setBusy] = useState(false)
  const [powerBusy, setPowerBusy] = useState(false)
  const [powerOverride, setPowerOverride] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [powerError, setPowerError] = useState<string | null>(null)
  const [optimistic, setOptimistic] = useState<ThinkerSelection | null>(null)
  const chipRef = useRef<HTMLButtonElement>(null)
  const effortRef = useRef<HTMLButtonElement>(null)

  const thinker = settings.value?.thinker
  const persistedEnabled = settings.value?.enabled !== false
  const enabled = powerOverride ?? persistedEnabled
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
  const model = findModel(groups, current)
  const efforts = model?.reasoning?.efforts ?? []
  const defaultEffort = model?.reasoning?.defaultEffort
  const explicitEffort = effective.reasoningEffort
  const effectiveEffort = explicitEffort === undefined || explicitEffort === ''
    ? defaultEffort
    : explicitEffort
  const effortName = effectiveEffort === undefined || effectiveEffort === ''
    ? '默认'
    : efforts.find(entry => entry.id === effectiveEffort)?.name ?? effectiveEffort
  const effortTone = efforts.length === 0 || effectiveEffort === undefined
    ? undefined
    : toneFor(
        efforts.find(entry => entry.id === effectiveEffort) ?? efforts[0]!,
        Math.max(0, efforts.findIndex(entry => entry.id === effectiveEffort)),
        efforts,
      )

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
    setEffortMenu(false)
    setError(null)
  }, [menu])

  const openEffort = useCallback((element: HTMLButtonElement | null): void => {
    if (element === null) return
    if (effortMenu) {
      setEffortMenu(false)
      return
    }
    setEffortMenu(true)
    setEffortAnchor(element.getBoundingClientRect())
    setMenu(false)
    setError(null)
  }, [effortMenu])

  const close = useCallback((): void => {
    setMenu(false)
    chipRef.current?.focus()
  }, [])

  const closeEffort = useCallback((): void => {
    setEffortMenu(false)
    effortRef.current?.focus()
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

  useEffect(() => {
    if (powerOverride !== null && persistedEnabled === powerOverride) setPowerOverride(null)
  }, [persistedEnabled, powerOverride])

  const togglePower = useCallback(async (next: boolean): Promise<void> => {
    setPowerBusy(true)
    setPowerError(null)
    setPowerOverride(next)
    const result = await saveEnabled(next)
    setPowerBusy(false)
    if (!result.ok) {
      setPowerOverride(null)
      setPowerError(result.error)
    }
  }, [saveEnabled])

  if (!available) return null

  const surfaceError = powerError ?? error

  return (
    <div className="sm-row sm-row-thinker" role="group" aria-label="分模型思考路由" data-off={!enabled ? 'true' : undefined}>
      <PowerSwitch
        checked={enabled}
        busy={powerBusy}
        disabled={settings.status !== 'ready'}
        label=""
        onToggle={next => { void togglePower(next) }}
      />

      <button
        ref={chipRef}
        type="button"
        className="sm-chip sm-chip-thinker"
        data-open={menu ? 'true' : undefined}
        aria-haspopup="dialog"
        aria-expanded={menu}
        aria-label={`思考模型：${name}`}
        title={settings.status === 'unavailable'
          ? 'split-mind 配置未暴露给当前 profile'
          : `思考模型：${current.provider} / ${isAuto ? '自动挑选' : current.model}`}
        disabled={busy || settings.status !== 'ready'}
        onMouseDown={event => event.preventDefault()}
        onClick={event => open(event.currentTarget)}
      >
        <span className="sm-chip-icon"><ThinkerIcon /></span>
        <span className="sm-chip-role" title="思考模型">思</span>
        <span className="sm-chip-text">
          {settings.status === 'loading' ? '读取中…' : settings.status === 'unavailable' ? '未接入' : name}
        </span>
        <Chevron />
      </button>

      {!isAuto && efforts.length > 0 && (
        <>
          <button
            ref={effortRef}
            type="button"
            className="sm-effort-trigger"
            data-open={effortMenu ? 'true' : undefined}
            data-tone={effortTone !== undefined ? 'true' : undefined}
            style={effortTone === undefined ? undefined : { '--sm-tone': effortTone } as React.CSSProperties}
            aria-haspopup="dialog"
            aria-expanded={effortMenu}
            aria-label={`思考强度：${effortName}`}
            title={`思考强度：${effortName}`}
            disabled={busy}
            onMouseDown={event => event.preventDefault()}
            onClick={event => openEffort(event.currentTarget)}
          >
            <span className="sm-effort-icon"><ThinkerIcon /></span>
            <span className="sm-effort-trigger-value">{effortName}</span>
            <Chevron />
          </button>
        </>
      )}

      {surfaceError !== null && !menu && !effortMenu && <span className="sm-error-dot" title={surfaceError}>!</span>}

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
          showEffort={false}
          onSelect={selection => { void apply(selection) }}
          onEffort={() => {}}
          onClose={close}
        />
      )}

      {effortMenu && effortAnchor !== null && (
        <EffortMenu
          anchor={effortAnchor}
          title="思考强度"
          modelName={name}
          efforts={efforts}
          current={explicitEffort}
          defaultEffort={defaultEffort}
          busy={busy}
          error={error}
          sliderOnly
          onPick={value => {
            setEffortMenu(false)
            void applyEffort(value)
          }}
          onClose={closeEffort}
        />
      )}
    </div>
  )
}
