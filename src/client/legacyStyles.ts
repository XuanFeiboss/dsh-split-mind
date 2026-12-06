/** Global stylesheet injected by the client plugin; removed with its fiber. */
export const LEGACY_STYLE_ID = 'dsh-split-mind-legacy-ui'

export const LEGACY_CSS = String.raw`
.split-mind-dock {
  box-sizing: border-box;
  flex: 1 1 0%;
  min-width: 0;
  width: auto;
  padding: 0 2px 2px;
  font-family: var(--dsw-font-family, inherit);
}

.split-mind-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  row-gap: 3px;
  min-height: 27px;
  padding: 1px 2px;
  color: var(--dsw-alias-label-secondary, #5f6368);
  font-size: 12px;
  line-height: 18px;
}

.split-mind-lead {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
  padding-left: 4px;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 11px;
  white-space: nowrap;
}

.split-mind-mark {
  position: relative;
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--dsw-alias-brand-primary, #4f7cff);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary, #4f7cff) 16%, transparent);
}

.split-mind-mark::after {
  position: absolute;
  top: 5px;
  left: 5px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--dsw-alias-state-success-primary, #2e9b62);
  content: '';
}

.split-mind-trigger {
  display: inline-flex;
  flex: 0 1 auto;
  align-items: center;
  min-width: 88px;
  gap: 5px;
  max-width: 46vw;
  height: 24px;
  padding: 0 7px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.1));
  border-radius: var(--dsw-radius-sm, 6px);
  background: var(--dsw-alias-bg-layer-1, rgba(255, 255, 255, 0.55));
  color: var(--dsw-alias-label-secondary, #5f6368);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease;
}

@media (hover: hover) {
  .split-mind-trigger:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.05));
  }
}

.split-mind-trigger[data-open='true'] {
  border-color: var(--dsw-alias-border-selected, var(--dsw-alias-brand-primary, #4f7cff));
  background: var(--dsw-alias-interactive-bg-active, rgba(0, 0, 0, 0.06));
}

.split-mind-trigger:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #4f7cff));
}

.split-mind-trigger:disabled {
  cursor: default;
  opacity: 0.55;
}

.split-mind-role {
  flex: none;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 11px;
}

.split-mind-model {
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-primary, #1f2328);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.split-mind-effort {
  flex: none;
  color: var(--dsw-alias-label-caption, #9aa0a6);
  font-size: 11px;
}

.split-mind-chevron {
  flex: none;
  color: var(--dsw-alias-label-caption, #9aa0a6);
  font-size: 10px;
  transition: transform 120ms ease;
}

.split-mind-trigger[data-open='true'] .split-mind-chevron {
  transform: rotate(180deg);
}

.split-mind-effort-trigger {
  flex: 0 0 auto;
}

.split-mind-dock[data-off='true'] .split-mind-trigger,
.split-mind-dock[data-off='true'] .split-mind-effort-trigger,
.split-mind-dock[data-off='true'] .split-mind-plan {
  opacity: 0.5;
}

.split-mind-arrow {
  flex: none;
  color: var(--dsw-alias-label-dimmed, #b6bbc3);
  font-size: 11px;
}

.split-mind-spacer {
  flex: 1;
  min-width: 0;
}

.split-mind-plan {
  flex: none;
  padding: 0 2px;
  color: var(--dsw-alias-label-caption, #9aa0a6);
  font-size: 11px;
  white-space: nowrap;
}

.split-mind-plan[data-off='true'] {
  opacity: 0.55;
}

.split-mind-error {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-state-error-primary, #c5221f);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ---- menu ---- */

.split-mind-menu {
  position: fixed;
  z-index: 1300;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  isolation: isolate;
  max-height: min(380px, calc(100dvh - 96px));
  padding: 5px;
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.1));
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-overlay, #fff));
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(12px));
  box-shadow: var(--dsw-elevation-prominent, 0 8px 32px rgba(0, 0, 0, 0.18));
  color: var(--dsw-alias-label-primary, #1f2328);
  font-family: var(--dsw-font-family, inherit);
  font-size: 12px;
}

.split-mind-menu-head {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
  padding: 4px 7px 6px;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 11px;
}

.split-mind-menu-title {
  color: var(--dsw-alias-label-primary, #1f2328);
  font-weight: 600;
}

.split-mind-menu-sub {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.split-mind-search {
  box-sizing: border-box;
  flex: none;
  width: 100%;
  height: 26px;
  margin: 0 0 4px;
  padding: 0 8px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.1));
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-primary, #1f2328);
  font: inherit;
  font-size: 12px;
  outline: none;
}

.split-mind-search:focus {
  border-color: var(--dsw-alias-border-selected, var(--dsw-alias-brand-primary, #4f7cff));
}

.split-mind-scroll {
  min-height: 0;
  overflow: auto;
  --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2);
  --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2);
}

.split-mind-group {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 6px 7px 3px;
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-overlay, #fff));
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 10px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.split-mind-option {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  min-height: 28px;
  padding: 4px 7px;
  border: 0;
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-primary, #1f2328);
  font: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}

.split-mind-option:hover,
.split-mind-option:focus-visible {
  outline: none;
  background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.06));
}

.split-mind-option[data-selected='true'] {
  background: var(--dsw-alias-interactive-bg-active, rgba(0, 0, 0, 0.08));
}

.split-mind-option:disabled {
  cursor: default;
  opacity: 0.5;
}

.split-mind-option-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.split-mind-option-desc {
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-caption, #9aa0a6);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.split-mind-badge {
  flex: none;
  padding: 0 5px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.1));
  border-radius: 999px;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 9px;
  line-height: 15px;
}

.split-mind-check {
  flex: none;
  margin-left: auto;
  color: var(--dsw-alias-brand-primary, #4f7cff);
  font-size: 13px;
}

.split-mind-efforts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  flex: none;
  padding: 4px 7px 6px;
  border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.08));
}

.split-mind-efforts-label {
  margin-right: 2px;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 10px;
}

.split-mind-chip {
  height: 21px;
  padding: 0 7px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.1));
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #5f6368);
  font: inherit;
  font-size: 10px;
  cursor: pointer;
}

.split-mind-chip:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.06));
}

.split-mind-chip[data-selected='true'] {
  border-color: var(--dsw-alias-brand-primary, #4f7cff);
  background: var(--dsw-alias-brand-primary, #4f7cff);
  color: var(--dsw-alias-label-on-color, #fff);
}

.split-mind-chip:disabled {
  cursor: default;
  opacity: 0.55;
}

.split-mind-status {
  padding: 9px 8px;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 11px;
  line-height: 17px;
}

.split-mind-menu-error {
  margin: 2px 4px 4px;
  padding: 5px 7px;
  border-radius: var(--dsw-radius-sm, 6px);
  background: var(--dsw-alias-interactive-bg-hover-danger, rgba(197, 34, 31, 0.08));
  color: var(--dsw-alias-state-error-primary, #c5221f);
  font-size: 10px;
  line-height: 15px;
}

.split-mind-loading {
  display: inline-block;
  width: 9px;
  height: 9px;
  margin-right: 5px;
  border: 1.5px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.2));
  border-top-color: var(--dsw-alias-brand-primary, #4f7cff);
  border-radius: 50%;
  vertical-align: -1px;
  animation: split-mind-spin 700ms linear infinite;
}

@keyframes split-mind-spin {
  to { transform: rotate(360deg); }
}

@media (max-width: 1320px) {
  .split-mind-bar {
    gap: 5px;
  }

  .split-mind-spacer {
    display: none;
  }
}

@media (max-width: 1120px) {
  /* Keep both model names legible; the lead mark and plan label are auxiliary. */
  .split-mind-lead,
  .split-mind-plan { display: none; }
}

@media (max-width: 720px) {
  .split-mind-trigger { max-width: 42vw; }
}

@media (prefers-reduced-motion: reduce) {
  .split-mind-chevron,
  .split-mind-trigger { transition: none; }
  .split-mind-loading { animation-duration: 2400ms; }
}

/* Narrow composers give the dock ~260px; the five controls cannot share one
   line. Drop decorative pieces and let the bar wrap into two tidy lines. */
@media (max-width: 1120px) {
  .split-mind-bar {
    gap: 4px;
  }

  .split-mind-dock .sm-power-label,
  .split-mind-arrow,
  .split-mind-spacer {
    display: none;
  }
}
`
