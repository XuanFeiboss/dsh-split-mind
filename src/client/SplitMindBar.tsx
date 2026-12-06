/**
 * The Codex-like split-model strip in the composer dock:
 *
 *   分模型  ● 思考 [V4 Pro · high ⌄]  →  ● 执行 [Flash ⌄]      预判 smart
 *
 * Both routes are adjustable from the same line. Thinker edits the plugin
 * row through the shared settings form; executor uses the same per-session
 * model directory as the native model seat, so either entry stays in sync.
 */

import { useCallback, useMemo, useRef, useState } from 'react'
import type { ModelProviderGroup } from '@deepseek-ai/dsh-api-session-controller/types'
import type { ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client'
import type { ModelDirectoryState } from '@deepseek-ai/dsh-client-ui-model-selection/client'
import type { InjectFace } from '@deepseek-ai/dsh-client-ui-slots'
import { ModelMenu, type MenuCurrent, type MenuSelection } from './LegacyModelMenu.js'
import type { SplitMindBarInjected, SplitMindSettings } from './types.js'

type BarProps = InjectFace<SplitMindBarInjected>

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

function effortLabel(groups: readonly ModelProviderGroup[], current: MenuCurrent | null): string | undefined {
  if (current === null || current.model === '') return undefined
  const model = findModel(groups, current.provider, current.model)
  const effort = current.reasoningEffort === undefined || current.reasoningEffort === ''
    ? model?.reasoning?.defaultEffort
    : current.reasoningEffort
  if (effort === undefined || effort === '') return undefined
  return model?.reasoning?.efforts.find(entry => entry.id === effort)?.name ?? effort
}

function planLabel(settings: SplitMindSettings | undefined): string {
  const plan = settings?.autoPlan ?? 'smart'
  if (plan === 'off') return '预判关'
  if (plan === 'always') return '每轮预判'
  return '智能预判'
}

export function SplitMindBar({ useDirectory, useSettings, selectExecutor, saveThinker }: BarProps) {
  const directory = useDirectory((snapshot: ModelDirectoryState) => snapshot)
  const settings = useSettings((snapshot: ConfigFormSnapshot<SplitMindSettings>) => snapshot)
  const [menu, setMenu] = useState<'thinker' | 'executor' | null>(null)
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  const [busy, setBusy] = useState<'thinker' | 'executor' | null>(null)
  const [thinkerError, setThinkerError] = useState<string | null>(null)
  const [executorError, setExecutorError] = useState<string | null>(null)
  const thinkerRef = useRef<HTMLButtonElement>(null)
  const executorRef = useRef<HTMLButtonElement>(null)

  const config = settings.value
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
  const thinkerEffort = isAuto ? undefined : effortLabel(groups, thinkerCurrent)
  const executorName = modelLabel(groups, executorCurrent, '选择模型')
  const executorEffort = effortLabel(groups, executorCurrent)

  const open = useCallback((mode: 'thinker' | 'executor', element: HTMLButtonElement | null): void => {
    if (element === null) return
    setMenu(current => current === mode ? null : mode)
    setAnchor(element.getBoundingClientRect())
    setThinkerError(null)
    setExecutorError(null)
  }, [])

  const close = useCallback((): void => {
    const previous = menu
    setMenu(null)
    if (previous === 'thinker') thinkerRef.current?.focus()
    else if (previous === 'executor') executorRef.current?.focus()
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

  const selectedMenu = menu === 'thinker'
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

  return (
    <div className="split-mind-dock" data-split-mind-bar>
      <div className="split-mind-bar">
        <span className="split-mind-lead"><span className="split-mind-mark" />分模型</span>
        <button
          ref={thinkerRef}
          type="button"
          className="split-mind-trigger"
          data-open={menu === 'thinker' ? 'true' : undefined}
          aria-haspopup="dialog"
          aria-expanded={menu === 'thinker'}
          aria-label={`思考模型：${thinkerName}${thinkerEffort === undefined ? '' : `，推理 ${thinkerEffort}`}`}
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
          {thinkerEffort !== undefined && <span className="split-mind-effort">{thinkerEffort}</span>}
          <span className="split-mind-chevron">⌄</span>
        </button>
        <span className="split-mind-arrow">→</span>
        <button
          ref={executorRef}
          type="button"
          className="split-mind-trigger"
          data-open={menu === 'executor' ? 'true' : undefined}
          aria-haspopup="dialog"
          aria-expanded={menu === 'executor'}
          aria-label={`执行模型：${executorName}${executorEffort === undefined ? '' : `，推理 ${executorEffort}`}`}
          title={executorCurrent === null ? '选择执行模型' : `${executorCurrent.provider} / ${executorCurrent.model}`}
          disabled={busy !== null}
          onClick={event => open('executor', event.currentTarget)}
        >
          <span className="split-mind-role">执行</span>
          <span className="split-mind-model">{executorName}</span>
          {executorEffort !== undefined && <span className="split-mind-effort">{executorEffort}</span>}
          <span className="split-mind-chevron">⌄</span>
        </button>
        {directory.status === 'selecting' && <span className="split-mind-loading" aria-hidden />}
        {directory.routable === false && <span className="split-mind-error">当前执行模型不在目录中</span>}
        {thinkerError !== null && menu !== 'thinker' && <span className="split-mind-error" title={thinkerError}>思考模型保存失败</span>}
        {executorError !== null && menu !== 'executor' && <span className="split-mind-error" title={executorError}>执行模型切换失败</span>}
        <span className="split-mind-spacer" />
        <span className="split-mind-plan" data-off={config?.autoPlan === 'off' ? 'true' : undefined}>{planLabel(config)}</span>
      </div>
      {selectedMenu !== null && anchor !== null && (
        <ModelMenu
          mode={selectedMenu.mode}
          anchor={anchor}
          groups={groups}
          failures={directory.failures}
          status={directory.status}
          current={selectedMenu.current}
          autoSelected={selectedMenu.autoSelected}
          error={selectedMenu.error}
          busy={busy === selectedMenu.mode}
          onSelect={selectedMenu.onSelect}
          onClose={close}
        />
      )}
    </div>
  )
}
