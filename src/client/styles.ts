/** Global stylesheet injected by the client plugin; removed with its fiber. */
export const STYLE_ID = 'dsh-split-mind-ui'

export const CSS = String.raw`
/* ---- composer-row chips ------------------------------------------------ */

.sm-row {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
  max-width: 100%;
}

/* Linked mode: dsh-composer-model-controls owns the executor effort chip and
   the composer ring, so the original split-mind dock steps aside and only the
   thinker chip joins the composer tool row. Without that companion the linked
   row is hidden and the original dock stays exactly as it was. */
body:not(:has([data-mec-chip='effort'])) .sm-row-thinker {
  display: none;
}

body:has([data-mec-chip='effort']) .split-mind-dock {
  display: none;
}

.sm-chip {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 230px;
  min-height: 26px;
  padding: 0 6px;
  border: 0;
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-secondary, #5f6368);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  white-space: nowrap;
  cursor: pointer;
}

.sm-chip:not(:disabled):hover,
.sm-chip[data-open='true'] {
  background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.05));
  color: var(--dsw-alias-label-primary, #1f2328);
}

.sm-chip:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #4f7cff));
}

.sm-chip:disabled {
  opacity: 0.55;
  cursor: default;
}

.sm-chip-icon,
.sm-chip-chev {
  flex: none;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
}

.sm-chip[data-tone] .sm-chip-icon {
  color: var(--sm-tone, var(--dsw-alias-label-tertiary, #8a8f98));
}

.sm-chip-role {
  flex: none;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 11px;
  font-weight: 500;
}

.sm-chip-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-chip-effort {
  flex: none;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 11px;
  font-weight: 400;
}

.sm-chip-chev {
  transition: transform 120ms ease;
}

.sm-chip[data-open='true'] .sm-chip-chev {
  transform: rotate(180deg);
}

.sm-error-dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 14px;
  height: 14px;
  margin-left: 2px;
  border-radius: 50%;
  background: var(--dsw-alias-state-error-primary, #c5221f);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
}

/* ---- Codex-style popover ----------------------------------------------- */

.sm-menu {
  position: fixed;
  z-index: 2147483000;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  width: 340px;
  max-height: min(430px, calc(100dvh - 96px));
  padding: 12px;
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.25));
  border-radius: 14px;
  /* Composite the theme's translucent menu tint over the solid layer so
     underlying composer text never ghosts through the panel. */
  background-color: var(--dsw-alias-bg-layer-2, #fff);
  background-image: linear-gradient(
    var(--dsw-specific-menu, transparent),
    var(--dsw-specific-menu, transparent)
  );
  box-shadow: var(--dsw-elevation-panel, 0 16px 40px rgba(0, 0, 0, 0.3));
  color: var(--dsw-alias-label-primary, #1f2328);
  font-family: var(--dsw-font-family, inherit);
  font-size: 13px;
  line-height: 20px;
  backdrop-filter: none;
  isolation: isolate;
}

.sm-menu-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  flex: none;
  margin-bottom: 10px;
}

.sm-menu-heading {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.sm-menu-title {
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.sm-menu-sub {
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-caption, #9aa0a6);
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-menu-value {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-primary, #1f2328);
  font-size: 13px;
  font-weight: 600;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-search {
  box-sizing: border-box;
  flex: none;
  width: 100%;
  height: 30px;
  margin: 0 0 8px;
  padding: 0 9px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.1));
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-primary, #1f2328);
  font: inherit;
  font-size: 12px;
  outline: none;
}

.sm-search:focus {
  border-color: var(--dsw-alias-border-selected, var(--dsw-alias-brand-primary, #4f7cff));
}

/* ---- effort slider ----------------------------------------------------- */

.sm-effort {
  flex: none;
  margin-bottom: 8px;
  padding: 0 2px;
}

.sm-effort-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.sm-effort-label {
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 11px;
  font-weight: 600;
}

.sm-default {
  padding: 0 5px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font: inherit;
  font-size: 10px;
  line-height: 18px;
  cursor: pointer;
}

.sm-default:hover,
.sm-default[data-active='true'] {
  background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.06));
  color: var(--dsw-alias-label-primary, #1f2328);
}

.sm-slider {
  position: relative;
  box-sizing: border-box;
  height: 50px;
  margin: 0 7px;
  padding-top: 4px;
  outline: none;
  touch-action: none;
  user-select: none;
  cursor: pointer;
}

.sm-slider:focus-visible .sm-knob {
  outline: 2px solid var(--dsw-alias-state-business-primary, #4f7cff);
  outline-offset: 3px;
}

.sm-track {
  position: absolute;
  top: 13px;
  right: 0;
  left: 0;
  height: 8px;
  border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.2));
  overflow: hidden;
}

.sm-fill {
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
  border-radius: 999px;
  background: var(--sm-tone, #4f7cff);
  transition: width 120ms ease, background 160ms ease;
}

.sm-slider[data-dragging='true'] .sm-fill {
  transition: background 160ms ease;
}

.sm-knob {
  position: absolute;
  top: 9px;
  width: 16px;
  height: 16px;
  margin-left: -8px;
  border-radius: 50%;
  background: #fff;
  box-shadow:
    0 0 0 2px rgba(0, 0, 0, 0.18),
    0 2px 6px rgba(0, 0, 0, 0.35),
    0 0 0 4px var(--sm-halo, rgba(128, 128, 128, 0.25));
  transition: left 120ms ease, box-shadow 160ms ease;
}

.sm-slider[data-dragging='true'] .sm-knob {
  transition: box-shadow 160ms ease;
}

.sm-stop-label {
  position: absolute;
  top: 28px;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 11px;
  line-height: 18px;
  transform: translateX(-50%);
  white-space: nowrap;
  pointer-events: none;
}

.sm-stop-label[data-first='true'] {
  transform: translateX(0);
}

.sm-stop-label[data-last='true'] {
  transform: translateX(-100%);
}

.sm-no-effort {
  padding: 2px 2px 8px;
  color: var(--dsw-alias-label-caption, #9aa0a6);
  font-size: 11px;
}

/* ---- model list -------------------------------------------------------- */

.sm-scroll {
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2);
  --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2);
}

.sm-group {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 6px 6px 4px;
  background-color: var(--dsw-alias-bg-layer-2, #fff);
  background-image: linear-gradient(
    var(--dsw-specific-menu, transparent),
    var(--dsw-specific-menu, transparent)
  );
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 10px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.sm-option {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 32px;
  padding: 4px 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-primary, #1f2328);
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.sm-option:hover:not(:disabled),
.sm-option:focus-visible {
  outline: none;
  background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.06));
}

.sm-option[data-selected='true'] {
  background: var(--dsw-alias-interactive-bg-active, rgba(0, 0, 0, 0.08));
}

.sm-option:disabled {
  opacity: 0.55;
  cursor: default;
}

.sm-option-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.sm-option-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-option-desc {
  overflow: hidden;
  color: var(--dsw-alias-label-caption, #9aa0a6);
  font-size: 10px;
  line-height: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-check {
  flex: none;
  color: var(--dsw-alias-state-success-primary, #2e9b62);
  font-size: 13px;
  font-weight: 700;
}

.sm-badge {
  flex: none;
  padding: 0 5px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.1));
  border-radius: 999px;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 9px;
  line-height: 15px;
}

.sm-status {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 6px;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 11px;
  white-space: pre-wrap;
}

.sm-menu-error {
  flex: none;
  margin-bottom: 6px;
  padding: 5px 7px;
  border-radius: 6px;
  background: var(--dsw-alias-state-error-secondary, rgba(197, 34, 31, 0.1));
  color: var(--dsw-alias-state-error-primary, #c5221f);
  font-size: 11px;
}

.sm-loading {
  display: inline-block;
  width: 10px;
  height: 10px;
  border: 1.5px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: sm-spin 800ms linear infinite;
}

@keyframes sm-spin {
  to { transform: rotate(360deg); }
}

@media (max-width: 900px) {
  .sm-chip {
    max-width: 160px;
  }
}

@media (max-width: 720px) {
  .sm-chip-role {
    display: none;
  }
  .sm-chip {
    max-width: 128px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .sm-chip-chev,
  .sm-fill,
  .sm-knob {
    transition: none;
  }
  .sm-loading {
    animation-duration: 2400ms;
  }
}

/* ---- master switch ----------------------------------------------------- */

.sm-power {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 4px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
}

.sm-power:not(:disabled):hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.05));
  color: var(--dsw-alias-label-secondary, #5f6368);
}

.sm-power:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #4f7cff));
}

.sm-power:disabled {
  opacity: 0.55;
  cursor: default;
}

.sm-power-track {
  position: relative;
  flex: none;
  width: 26px;
  height: 15px;
  border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.28));
  transition: background 160ms ease;
}

.sm-power-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
  transition: transform 160ms ease;
}

.sm-power[data-on='true'] .sm-power-track {
  background: #2e9b62;
}

.sm-power[data-on='true'] .sm-power-thumb {
  transform: translateX(11px);
}

.sm-power[data-busy='true'] .sm-power-track {
  opacity: 0.65;
}

.sm-power-label {
  color: var(--dsw-alias-label-secondary, #5f6368);
  font-size: 12px;
}

/* ---- dedicated effort trigger / popover -------------------------------- */

.sm-effort-trigger {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 26px;
  padding: 0 5px;
  border: 0;
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
}

.sm-effort-trigger:not(:disabled):hover,
.sm-effort-trigger[data-open='true'] {
  background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.05));
  color: var(--dsw-alias-label-secondary, #5f6368);
}

.sm-effort-trigger:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #4f7cff));
}

.sm-effort-trigger:disabled {
  opacity: 0.5;
  cursor: default;
}

.sm-effort-trigger[data-tone] {
  color: var(--sm-tone, var(--dsw-alias-label-tertiary, #8a8f98));
}

.sm-effort-menu {
  width: 214px;
  max-height: none;
  padding: 9px;
}

.sm-effort-menu-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 1px;
}

.sm-effort-menu-title {
  color: var(--dsw-alias-label-primary, #1f2328);
  font-size: 12px;
  font-weight: 600;
}

.sm-effort-menu-model {
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-effort-menu-sub {
  margin-bottom: 7px;
  color: var(--dsw-alias-label-caption, #9aa0a6);
  font-size: 10px;
}

.sm-effort-menu-slider {
  margin: 0 0 6px;
  padding: 0 2px;
}

.sm-effort-menu-slider .sm-effort-head {
  margin-bottom: 2px;
}

.sm-effort-current {
  overflow: hidden;
  color: var(--dsw-alias-label-secondary, #5f6368);
  font-size: 11px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-effort-menu-slider .sm-slider {
  height: 44px;
}

.sm-effort-option {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 34px;
  padding: 5px 6px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-primary, #1f2328);
  font: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}

.sm-effort-option:hover:not(:disabled),
.sm-effort-option:focus-visible {
  background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.05));
  outline: none;
}

.sm-effort-option[data-selected='true'] {
  background: var(--dsw-alias-interactive-bg-selected, rgba(79, 124, 255, 0.1));
}

.sm-effort-option:disabled {
  opacity: 0.55;
  cursor: default;
}

.sm-effort-dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  box-shadow: 0 0 0 2px rgba(128, 128, 128, 0.12);
}

.sm-effort-dot[data-neutral='true'] {
  background: var(--dsw-alias-label-caption, #9aa0a6);
}

.sm-effort-option-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.sm-effort-option-name {
  color: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 16px;
}

.sm-effort-option-desc {
  overflow: hidden;
  color: var(--dsw-alias-label-caption, #9aa0a6);
  font-size: 10px;
  line-height: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-effort-check {
  flex: none;
  color: #2e9b62;
  font-size: 12px;
}

.sm-effort-empty {
  padding: 4px 6px 2px;
  color: var(--dsw-alias-label-caption, #9aa0a6);
  font-size: 11px;
}

.sm-effort-status {
  padding: 4px 6px 0;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 10px;
}

.sm-effort-error {
  max-height: 44px;
  margin-top: 4px;
  overflow: hidden;
  color: var(--dsw-alias-state-error-primary, #d93025);
  font-size: 10px;
  line-height: 14px;
}

/* Linked row is width-sensitive: the native model seat hides its label when
   the whole tool row cannot share one line. Trim only this row's padding. */
.sm-row-thinker .sm-power {
  padding: 0;
}

.sm-row-thinker .sm-chip {
  gap: 3px;
  padding: 0 4px;
}

.sm-row-thinker .sm-effort-trigger {
  gap: 2px;
  padding: 0 4px 0 3px;
  border-right: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.12));
}

.sm-effort-prefix,
.sm-effort-trigger-label {
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 10px;
  font-weight: 500;
}

.sm-effort-icon {
  display: inline-flex;
  flex: none;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
}

.sm-effort-icon svg {
  width: 12px;
  height: 12px;
}

/* A paused split-mind must look paused even when the composer is still
   usable: dim only the controls owned by this plugin. */
.sm-row-thinker[data-off='true'] .sm-chip,
.sm-row-thinker[data-off='true'] .sm-effort-trigger {
  opacity: 0.5;
}

@media (max-width: 720px) {
  /* The native model label is the first thing to lose room on narrow
     composers; keep the separator, drop the decorative sparkle. */
  .sm-row-thinker .sm-effort-icon {
    display: none;
  }
}
`
