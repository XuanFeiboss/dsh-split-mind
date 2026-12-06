/**
 * Client-side contracts for the split-mind composer controls.
 * All host state is reached through injected Cordis services; the component
 * only receives plain data, callbacks and observable hooks.
 */

import type { ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client'
import type { ModelDirectoryState } from '@deepseek-ai/dsh-client-ui-model-selection/client'
import type { HostObservable } from '@deepseek-ai/dsh-client-ui-slots'
import type { ModelProviderGroup, ModelSelection } from '@deepseek-ai/dsh-api-session-controller/types'

/** The plugin row's resolved configuration, as the settings form reports it. */
export interface SplitMindSettings {
  enabled?: boolean
  thinker?: {
    provider?: string
    model?: string
    reasoningEffort?: string
    maxTokens?: number
    timeoutMs?: number
  }
  autoPlan?: 'off' | 'smart' | 'always'
  thinkTool?: boolean
  [key: string]: unknown
}

/** One applied thinker route (model may be empty for auto). */
export interface ThinkerSelection {
  provider: string
  model: string
  reasoningEffort?: string
}

/** Result shown inline in the controls/menu. */
export type ActionResult = { ok: true } | { ok: false; error: string }

/** Data and verbs injected into the original composer dock bar (fallback mode). */
export interface SplitMindBarInjected {
  hooks: {
    directory: HostObservable<ModelDirectoryState>
    settings: HostObservable<ConfigFormSnapshot<SplitMindSettings>>
  }
  selectExecutor(selection: ModelSelection): Promise<ActionResult>
  saveThinker(selection: ThinkerSelection): Promise<ActionResult>
  saveEnabled(enabled: boolean): Promise<ActionResult>
}

/** Data and verbs injected into the linked composer control row. */
export interface SplitMindControlsInjected {
  /** False for addressed subagent sessions and missing catalogs. */
  available: boolean
  hooks: {
    /** Shared per-session model directory (same state as the native model seat). */
    directory: HostObservable<ModelDirectoryState>
    /** The split-mind plugin row's configuration form. */
    settings: HostObservable<ConfigFormSnapshot<SplitMindSettings>>
  }
  /** Select the executor model through the session's shared model directory. */
  selectExecutor(selection: ModelSelection): Promise<ActionResult>
  /** Persist the thinker route into the plugin's profile config. */
  saveThinker(selection: ThinkerSelection): Promise<ActionResult>
  /** Flip the live split-mind master switch. */
  saveEnabled(enabled: boolean): Promise<ActionResult>
}

/** Catalog groups plus their failures, passed to the menu. */
export interface CatalogView {
  groups: readonly ModelProviderGroup[]
  failures: readonly { id: string; name: string; message: string }[]
  status: ModelDirectoryState['status']
  error: string | null
}
