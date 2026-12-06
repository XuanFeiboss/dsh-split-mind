/**
 * Browser half: a Codex-style split-model strip in the composer dock.
 *
 * Data comes from two shared client services:
 * - `ctx.modelDirectories` — the same per-session catalog and selection path
 *   used by the native composer model seat, so both entries stay in sync;
 * - `ctx.configForms` — the plugin row's live settings form, so thinker edits
 *   persist in the profile and apply without touching the YAML by hand.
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
import { CSS, STYLE_ID } from './styles.js'
import type { SplitMindBarInjected, SplitMindSettings, ThinkerSelection } from './types.js'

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
 * Mount the strip and own its global stylesheet.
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
  }, 'split-mind: composer bar styles')

  ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
    name: 'conversation.composer.dock',
    id: 'split-mind',
    order: 15,
    inject: (sessionId: string): SplitMindBarInjected => {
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

      let directory: ReturnType<typeof ctx.modelDirectories.directoryFor>
      try {
        directory = ctx.modelDirectories.directoryFor(sessionId as SessionId)
        void directory.load().catch(() => { /* the store exposes the failure */ })
      } catch (error) {
        // Addressed subagent sessions have no composer directory; keep the bar
        // inert instead of failing the whole slot entry.
        const message = error instanceof Error ? error.message : String(error)
        return {
          hooks: {
            directory: staticObservable(unavailableDirectory(message)),
            settings: form,
          },
          selectExecutor: async () => ({ ok: false, error: message }),
          saveThinker,
        }
      }

      return {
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
      }
    },
  }, SplitMindBar))
}
