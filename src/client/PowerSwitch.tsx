/**
 * The master switch shared by the original dock bar and the linked composer
 * row. It writes `split-mind.config.enabled` through the settings form; the
 * host reads that field live, so flipping it pauses/resumes think, auto-plan
 * and the prompt section without reloading the profile.
 */

export interface PowerSwitchProps {
  checked: boolean
  busy: boolean
  disabled?: boolean
  label?: string
  title?: string
  onToggle(next: boolean): void
}

export function PowerSwitch({ checked, busy, disabled = false, label = '分模型', title, onToggle }: PowerSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={title ?? `${label}总开关`}
      className="sm-power"
      data-on={checked ? 'true' : undefined}
      data-busy={busy ? 'true' : undefined}
      disabled={disabled || busy}
      title={title ?? (checked ? '分模型已启用，点击暂停' : '分模型已暂停，点击启用')}
      onMouseDown={event => event.preventDefault()}
      onClick={() => onToggle(!checked)}
    >
      <span className="sm-power-track" aria-hidden><span className="sm-power-thumb" /></span>
      {label !== '' && <span className="sm-power-label">{label}</span>}
    </button>
  )
}
