/**
 * The original split-mind strip in the composer dock (fallback when
 * `dsh-composer-model-controls` is absent):
 *
 *   [开关] 分模型  思考 [V4 Pro ⌄] [强度 high ⌄]  →  执行 [Flash ⌄] [强度 low ⌄]  智能预判
 *
 * Model picker and effort picker are separate buttons. The switch writes the
 * live `enabled` field; think, auto-plan and the prompt section observe it on
 * the next turn. Thinker edits the plugin row; executor uses the same
 * per-session model directory as the native model seat.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ModelProviderGroup } from '@deepseek-ai/dsh-api-session-controller/types'
import type { ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client'
import type { ModelDirectoryState } from '@deepseek-ai/dsh-client-ui-model-selection/client'
import type { InjectFace } from '@deepseek-ai/dsh-client-ui-slots'
import { ModelMenu, type MenuCurrent, type MenuSelection } from './LegacyModelMenu.js'
import { EffortMenu } from './EffortMenu.js'
import { PowerSwitch } from './PowerSwitch.js'
import type { SplitMindBarInjected, SplitMindSettings } from './types.js'

type BarProps = InjectFace<SplitMindBarInjected>
type OpenMenu = 'thinker' | 'executor' | 'thinkerEffort' | 'executorEffort' | null

function findModel(groups: readonly ModelProviderGroup[], provider: string | undefined, model: string | undefined) {
  if (provider === undefined || model === undefined) return undefined
  for (const group of groups) {
    if (group.id !== provider) continue
    return group.models.find(entry => entry.id === model)
  }
  return undefined
}

function modelLabel(groups: readonly ModelProviderGroup[], current: MenuCurrent | null, fallback: string): string {
  if (current === null || current.model === '') return fallback
  return findModel(groups, current.provider, current.model)?.name ?? current.model
}

function effortLabel(
  groups: readonly ModelProviderGroup[],
  current: MenuCurrent | null,
): { text: string | undefined; explicit: string | undefined; defaultEffort: string | undefined } {
  if (current === null || current.model === '') return { text: undefined, explicit: undefined, defaultEffort: undefined }
  const model = findModel(groups, current.provider, current.model)
  const explicit = current.reasoningEffort === undefined || current.reasoningEffort === ''
    ? undefined
    : current.reasoningEffort
  const effective = explicit ?? model?.reasoning?.defaultEffort
  const text = effective === undefined || effective === ''
    ? undefined
    : model?.reasoning?.efforts.find(entry => entry.id === effective)?.name ?? effective
  return { text, explicit, defaultEffort: model?.reasoning?.defaultEffort }
}

function planLabel(settings: SplitMindSettings | undefined): string {
  const plan = settings?.autoPlan ?? 'smart'
  if (plan === 'off') return '预判关'
  if (plan === 'always') return '每轮预判'
  return '智能预判'
}

export function SplitMindBar({ useDirectory, useSettings, selectExecutor, saveThinker, saveEnabled }: BarProps) {
  const directory = useDirectory((snapshot: ModelDirectoryState) => snapshot)
  const settings = useSettings((snapshot: ConfigFormSnapshot<SplitMindSettings>) => snapshot)
  const [menu, setMenu] = useState<OpenMenu>(null)
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  const [busy, setBusy] = useState<'thinker' | 'executor' | 'power' | null>(null)
  const [thinkerError, setThinkerError] = useState<string | null>(null)
  const [executorError, setExecutorError] = useState<string | null>(null)
  const [powerError, setPowerError] = useState<string | null>(null)
  const [powerOverride, setPowerOverride] = useState<boolean | null>(null)
  const thinkerRef = useRef<HTMLButtonElement>(null)
  const executorRef = useRef<HTMLButtonElement>(null)
  const thinkerEffortRef = useRef<HTMLButtonElement>(null)
  const executorEffortRef = useRef<HTMLButtonElement>(null)

  const config = settings.value
  const persistedEnabled = config?.enabled !== false
  const enabled = powerOverride ?? persistedEnabled
  const thinker = config?.thinker
  const isAuto = thinker?.model === undefined || thinker.model === ''
  const thinkerCurrent = useMemo<MenuCurrent | null>(() => {
    if (thinker === undefined) return null
    return {
      provider: thinker.provider ?? 'deepseek-official',
      model: thinker.model ?? '',
      ...(thinker.reasoningEffort === undefined || thinker.reasoningEffort === '' ? {} : { reasoningEffort: thinker.reasoningEffort }),
    }
  }, [thinker])

  const executorSelection = directory.pending ?? directory.current
  const executorCurrent = useMemo<MenuCurrent | null>(() => {
    if (executorSelection === null) return null
    return {
      provider: executorSelection.provider,
      model: executorSelection.model,
      ...(executorSelection.reasoningEffort === undefined ? {} : { reasoningEffort: executorSelection.reasoningEffort }),
    }
  }, [executorSelection])

  const groups = directory.groups
  const thinkerName = isAuto ? '自动挑选' : modelLabel(groups, thinkerCurrent, '未配置')
  const thinkerEffortInfo = effortLabel(groups, thinkerCurrent)
  const thinkerModel = thinkerCurrent === null ? undefined : findModel(groups, thinkerCurrent.provider, thinkerCurrent.model)
  const executorName = modelLabel(groups, executorCurrent, '选择模型')
  const executorEffortInfo = effortLabel(groups, executorCurrent)
  const executorModel = executorCurrent === null ? undefined : findModel(groups, executorCurrent.provider, executorCurrent.model)

  const open = useCallback((kind: OpenMenu, element: HTMLButtonElement | null): void => {
    if (element === null) return
    setMenu(current => current === kind ? null : kind)
    setAnchor(element.getBoundingClientRect())
    setThinkerError(null)
    setExecutorError(null)
    setPowerError(null)
  }, [])

  const close = useCallback((): void => {
    const previous = menu
    setMenu(null)
    if (previous === 'thinker') thinkerRef.current?.focus()
    else if (previous === 'executor') executorRef.current?.focus()
    else if (previous === 'thinkerEffort') thinkerEffortRef.current?.focus()
    else if (previous === 'executorEffort') executorEffortRef.current?.focus()
  }, [menu])

  const applyThinker = useCallback(async (selection: MenuSelection): Promise<void> => {
    setBusy('thinker')
    setThinkerError(null)
    const result = await saveThinker({
      provider: selection.provider,
      model: selection.model,
      ...(selection.reasoningEffort === undefined ? {} : { reasoningEffort: selection.reasoningEffort }),
    })
    setBusy(null)
    if (!result.ok) {
      setThinkerError(result.error)
      return
    }
    setMenu(null)
    thinkerRef.current?.focus()
  }, [saveThinker])

  const applyExecutor = useCallback(async (selection: MenuSelection): Promise<void> => {
    setBusy('executor')
    setExecutorError(null)
    const result = await selectExecutor({
      provider: selection.provider,
      model: selection.model,
      ...(selection.reasoningEffort === undefined ? {} : { reasoningEffort: selection.reasoningEffort }),
    })
    setBusy(null)
    if (!result.ok) {
      setExecutorError(result.error)
      return
    }
    setMenu(null)
    executorRef.current?.focus()
  }, [selectExecutor])

  const applyThinkerEffort = useCallback(async (value: string | undefined): Promise<void> => {
    if (thinkerCurrent === null || thinkerCurrent.model === '') return
    setBusy('thinker')
    setThinkerError(null)
    const result = await saveThinker({
      provider: thinkerCurrent.provider,
      model: thinkerCurrent.model,
      ...(value === undefined ? {} : { reasoningEffort: value }),
    })
    setBusy(null)
    if (!result.ok) {
      setThinkerError(result.error)
      return
    }
    thinkerEffortRef.current?.focus()
  }, [saveThinker, thinkerCurrent])

  const applyExecutorEffort = useCallback(async (value: string | undefined): Promise<void> => {
    if (executorSelection === null) return
    setBusy('executor')
    setExecutorError(null)
    const result = await selectExecutor({
      provider: executorSelection.provider,
      model: executorSelection.model,
      ...(value === undefined ? {} : { reasoningEffort: value }),
    })
    setBusy(null)
    if (!result.ok) {
      setExecutorError(result.error)
      return
    }
    executorEffortRef.current?.focus()
  }, [executorSelection, selectExecutor])

  useEffect(() => {
    if (powerOverride !== null && persistedEnabled === powerOverride) setPowerOverride(null)
  }, [persistedEnabled, powerOverride])

  const togglePower = useCallback(async (next: boolean): Promise<void> => {
    setBusy('power')
    setPowerError(null)
    setPowerOverride(next)
    const result = await saveEnabled(next)
    setBusy(null)
    if (!result.ok) {
      setPowerOverride(null)
      setPowerError(result.error)
    }
  }, [saveEnabled])

  const modelMenu = menu === 'thinker'
    ? {
        mode: 'thinker' as const,
        current: thinkerCurrent,
        autoSelected: isAuto,
        error: thinkerError,
        onSelect: (selection: MenuSelection) => { void applyThinker(selection) },
      }
    : menu === 'executor'
      ? {
          mode: 'executor' as const,
          current: executorCurrent,
          autoSelected: false,
          error: executorError,
          onSelect: (selection: MenuSelection) => { void applyExecutor(selection) },
        }
      : null

  const effortMenu = menu === 'thinkerEffort'
    ? {
        title: '思考强度',
        modelName: thinkerName,
        efforts: thinkerModel?.reasoning?.efforts ?? [],
        current: thinkerEffortInfo.explicit,
        defaultEffort: thinkerEffortInfo.defaultEffort,
        error: thinkerError,
        onPick: (value: string | undefined) => { setMenu(null); void applyThinkerEffort(value) },
      }
    : menu === 'executorEffort'
      ? {
          title: '执行强度',
          modelName: executorName,
          efforts: executorModel?.reasoning?.efforts ?? [],
          current: executorEffortInfo.explicit,
          defaultEffort: executorEffortInfo.defaultEffort,
          error: executorError,
          onPick: (value: string | undefined) => { setMenu(null); void applyExecutorEffort(value) },
        }
      : null

  return (
    <div className="split-mind-dock" data-split-mind-bar data-off={!enabled ? 'true' : undefined}>
      <div className="split-mind-bar">
        <PowerSwitch
          checked={enabled}
          busy={busy === 'power'}
          disabled={settings.status !== 'ready'}
          onToggle={next => { void togglePower(next) }}
        />
        <button
          ref={thinkerRef}
          type="button"
          className="split-mind-trigger"
          data-open={menu === 'thinker' ? 'true' : undefined}
          aria-haspopup="dialog"
          aria-expanded={menu === 'thinker'}
          aria-label={`思考模型：${thinkerName}`}
          title={settings.status === 'unavailable'
            ? 'split-mind 配置未暴露给当前 profile'
            : `${thinkerCurrent?.provider ?? 'deepseek-official'} / ${thinkerCurrent?.model === '' || thinkerCurrent === null ? '自动挑选' : thinkerCurrent.model}`}
          disabled={busy !== null || settings.status !== 'ready'}
          onClick={event => open('thinker', event.currentTarget)}
        >
          <span className="split-mind-role">思考</span>
          <span className="split-mind-model">
            {settings.status === 'loading' ? '读取中…' : settings.status === 'unavailable' ? '未接入' : thinkerName}
          </span>
          <span className="split-mind-chevron">⌄</span>
        </button>
        {!isAuto && (thinkerModel?.reasoning?.efforts.length ?? 0) > 0 && (
          <button
            ref={thinkerEffortRef}
            type="button"
            className="sm-effort-trigger split-mind-effort-trigger"
            data-open={menu === 'thinkerEffort' ? 'true' : undefined}
            aria-haspopup="dialog"
            aria-expanded={menu === 'thinkerEffort'}
            aria-label={`思考强度：${thinkerEffortInfo.text ?? '默认'}`}
            title={`思考强度：${thinkerEffortInfo.text ?? '默认'}`}
            disabled={busy !== null}
            onClick={event => open('thinkerEffort', event.currentTarget)}
          >
            <span className="sm-effort-trigger-label">思</span>
            <span className="sm-effort-trigger-value">{thinkerEffortInfo.text ?? '默认'}</span>
            <span className="split-mind-chevron">⌄</span>
          </button>
        )}
        <span className="split-mind-arrow">→</span>
        <button
          ref={executorRef}
          type="button"
          className="split-mind-trigger"
          data-open={menu === 'executor' ? 'true' : undefined}
          aria-haspopup="dialog"
          aria-expanded={menu === 'executor'}
          aria-label={`执行模型：${executorName}`}
          title={executorCurrent === null ? '选择执行模型' : `${executorCurrent.provider} / ${executorCurrent.model}`}
          disabled={busy !== null}
          onClick={event => open('executor', event.currentTarget)}
        >
          <span className="split-mind-role">执行</span>
          <span className="split-mind-model">{executorName}</span>
          <span className="split-mind-chevron">⌄</span>
        </button>
        {(executorModel?.reasoning?.efforts.length ?? 0) > 0 && (
          <button
            ref={executorEffortRef}
            type="button"
            className="sm-effort-trigger split-mind-effort-trigger"
            data-open={menu === 'executorEffort' ? 'true' : undefined}
            aria-haspopup="dialog"
            aria-expanded={menu === 'executorEffort'}
            aria-label={`执行强度：${executorEffortInfo.text ?? '默认'}`}
            title={`执行强度：${executorEffortInfo.text ?? '默认'}`}
            disabled={busy !== null}
            onClick={event => open('executorEffort', event.currentTarget)}
          >
            <span className="sm-effort-trigger-label">执</span>
            <span className="sm-effort-trigger-value">{executorEffortInfo.text ?? '默认'}</span>
            <span className="split-mind-chevron">⌄</span>
          </button>
        )}
        {directory.status === 'selecting' && <span className="split-mind-loading" aria-hidden />}
        {directory.routable === false && <span className="split-mind-error">当前执行模型不在目录中</span>}
        {thinkerError !== null && menu !== 'thinker' && menu !== 'thinkerEffort' && <span className="split-mind-error" title={thinkerError}>思考模型保存失败</span>}
        {executorError !== null && menu !== 'executor' && menu !== 'executorEffort' && <span className="split-mind-error" title={executorError}>执行模型切换失败</span>}
        {powerError !== null && <span className="split-mind-error" title={powerError}>开关保存失败</span>}
        <span className="split-mind-spacer" />
        <span className="split-mind-plan" data-off={config?.autoPlan === 'off' ? 'true' : undefined}>{planLabel(config)}</span>
      </div>
      {modelMenu !== null && anchor !== null && (
        <ModelMenu
          mode={modelMenu.mode}
          anchor={anchor}
          groups={groups}
          failures={directory.failures}
          status={directory.status}
          current={modelMenu.current}
          autoSelected={modelMenu.autoSelected}
          error={modelMenu.error}
          busy={busy === modelMenu.mode}
          showEffort={false}
          onSelect={modelMenu.onSelect}
          onClose={close}
        />
      )}
      {effortMenu !== null && anchor !== null && (
        <EffortMenu
          anchor={anchor}
          title={effortMenu.title}
          modelName={effortMenu.modelName}
          efforts={effortMenu.efforts}
          current={effortMenu.current}
          defaultEffort={effortMenu.defaultEffort}
          busy={busy === (menu === 'thinkerEffort' ? 'thinker' : 'executor')}
          error={effortMenu.error}
          onPick={effortMenu.onPick}
          onClose={close}
        />
      )}
    </div>
  )
}
