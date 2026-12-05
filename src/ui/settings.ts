/**
 * User settings persisted in localStorage (this browser only).
 * The engraved TEXT is deliberately NOT stored: on a shared shop computer the
 * next person should not see the previous customer's text.
 */
import { DEFAULT_OPTIONS, type EngraveOptions } from '../core/engine';
import type { FormatId } from '../export/formats';

export interface Settings {
  fontKey: string;
  format: FormatId;
  options: EngraveOptions;
}

const KEY = 'engrave-text:settings:v1';

export const DEFAULT_SETTINGS: Settings = {
  fontKey: 'aref-ruqaa',
  format: 'dxf-r14',
  options: { ...DEFAULT_OPTIONS },
};

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const s = JSON.parse(raw) as Partial<Settings>;
    return {
      fontKey: typeof s.fontKey === 'string' ? s.fontKey : DEFAULT_SETTINGS.fontKey,
      format: typeof s.format === 'string' ? s.format : DEFAULT_SETTINGS.format,
      options: { ...DEFAULT_OPTIONS, ...(s.options ?? {}) },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // storage full or disabled (private mode): settings just won't persist
  }
}
