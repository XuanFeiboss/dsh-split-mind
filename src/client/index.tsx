/**
 * Browser half: two coordinated surfaces.
 *
 * - Original split-mind dock (`conversation.composer.dock`): the full
 *   thinker → executor strip, used when no companion effort plugin is present.
 * - Linked thinker chip (`conversation.input.right`): shown only when
 *   `dsh-composer-model-controls` owns the executor effort chip; our CSS hides
 *   the original dock then, so the two plugins share the composer without a
 *   duplicate executor control.
 *
 * Both read the same `ctx.modelDirectories` snapshot; the companion and the
 * native model seat stay in sync through that service.
 */

import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-model-selection/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-slots'
import type { HostObservable } from '@deepseek-ai/dsh-client-ui-slots'
import type { ModelDirectoryState } from '@deepseek-ai/dsh-client-ui-model-selection/client'
import type { ModelSelection } from '@deepseek-ai/dsh-api-session-controller/types'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { SplitMindBar } from './SplitMindBar.js'
import { SplitMindControls } from './SplitMindControls.js'
import { CSS, STYLE_ID } from './styles.js'
import { LEGACY_CSS, LEGACY_STYLE_ID } from './legacyStyles.js'
import type { SplitMindBarInjected, SplitMindControlsInjected, SplitMindSettings, ThinkerSelection } from './types.js'

/** Required client services: slot registry, shared model directory, settings form. */
export const inject = ['slots', 'modelDirectories', 'configForms']

function staticObservable<T>(value: T): HostObservable<T> {
  return {
    getSnapshot: () => value,
    subscribe: () => () => {},
  }
}

function unavailableDirectory(message: string): ModelDirectoryState {
  return {
    current: null,
    routable: false,
    groups: [],
    failures: [],
    status: 'error',
    pending: null,
    error: message,
  }
}

/**
 * Mount both surfaces and own their global stylesheets.
 * @param ctx - client root context.
 */
export function apply(ctx: Context): void {
  ctx.effect(() => {
    if (document.getElementById(STYLE_ID) !== null) return () => {}
    const style = document.createElement('style')
    style.id = STYLE_ID
    style.textContent = CSS
    document.head.append(style)
    return () => { style.remove() }
  }, 'split-mind: linked composer controls styles')

  ctx.effect(() => {
    if (document.getElementById(LEGACY_STYLE_ID) !== null) return () => {}
    const style = document.createElement('style')
    style.id = LEGACY_STYLE_ID
    style.textContent = LEGACY_CSS
    document.head.append(style)
    return () => { style.remove() }
  }, 'split-mind: original dock styles')

  const makeFace = (sessionId: string): SplitMindControlsInjected => {
    const form = ctx.configForms.get<SplitMindSettings>('split-mind')

    const saveThinker = async (selection: ThinkerSelection): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!form.getSnapshot().writable) return { ok: false, error: '当前 profile 不允许写入插件配置' }
      const ops: Parameters<typeof form.mutate>[0] = [
        { op: 'set', path: ['thinker', 'provider'], value: selection.provider },
        { op: 'set', path: ['thinker', 'model'], value: selection.model },
        ...(selection.reasoningEffort === undefined || selection.reasoningEffort === ''
          ? [{ op: 'unset' as const, path: ['thinker', 'reasoningEffort'] }]
          : [{ op: 'set' as const, path: ['thinker', 'reasoningEffort'], value: selection.reasoningEffort }]),
      ]
      try {
        const accepted = await form.mutate(ops)
        return accepted
          ? { ok: true }
          : { ok: false, error: '配置写入被拒绝，可能被其他窗口修改；请重试' }
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) }
      }
    }

    const saveEnabled = async (enabled: boolean): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!form.getSnapshot().writable) return { ok: false, error: '当前 profile 不允许写入插件配置' }
      try {
        const accepted = await form.mutate([{ op: 'set', path: ['enabled'], value: enabled }])
        return accepted
          ? { ok: true }
          : { ok: false, error: '配置写入被拒绝，可能被其他窗口修改；请重试' }
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) }
      }
    }

    let directory: ReturnType<typeof ctx.modelDirectories.directoryFor>
    try {
      directory = ctx.modelDirectories.directoryFor(sessionId as SessionId)
      void directory.load().catch(() => { /* the store exposes the failure */ })
    } catch (error) {
      // Addressed subagent sessions have no composer directory; keep both
      // surfaces inert instead of failing the slot entries.
      const message = error instanceof Error ? error.message : String(error)
      return {
        available: false,
        hooks: {
          directory: staticObservable(unavailableDirectory(message)),
          settings: form,
        },
        selectExecutor: async () => ({ ok: false, error: message }),
        saveThinker,
        saveEnabled,
      }
    }

    return {
      available: true,
      hooks: {
        directory: directory.store,
        settings: form,
      },
      selectExecutor: async (selection: ModelSelection) => {
        try {
          const result = await directory.select(selection)
          return result.ok
            ? { ok: true }
            : { ok: false, error: `${result.error.code}: ${result.error.message}` }
        } catch (error) {
          return { ok: false, error: error instanceof Error ? error.message : String(error) }
        }
      },
      saveThinker,
      saveEnabled,
    }
  }

  // Original full strip: fallback when the companion effort plugin is absent.
  ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
    name: 'conversation.composer.dock',
    id: 'split-mind',
    order: 15,
    inject: (sessionId: string): SplitMindBarInjected => makeFace(sessionId),
  }, SplitMindBar))

  // Linked thinker chip: CSS shows this row only when the companion's effort
  // chip exists, and hides the original dock in that mode.
  ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
    name: 'conversation.input.right',
    id: 'split-mind-linked',
    order: 10,
    inject: (sessionId: string): SplitMindControlsInjected => makeFace(sessionId),
  }, SplitMindControls))
}
