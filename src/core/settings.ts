/**
 * Settings and the cooling-off rule. Pure functions, platform-agnostic.
 *
 * A change that makes Algo stricter applies at once. A change that makes it
 * looser waits for the cooling-off period, and the user can cancel it at any
 * time before then.
 */

import type { Limits } from './limits';

export interface PlatformSettings {
  /** Filter id to "hidden". */
  filters: Record<string, boolean>;
  limits: Limits;
}

export interface Settings<P extends string = string> {
  platforms: Record<P, PlatformSettings>;
  coolingOffHours: number;
}

export type SettingKey =
  | { kind: 'filter'; platform: string; id: string }
  | { kind: 'limit'; platform: string; limit: keyof Limits }
  | { kind: 'coolingOff' };

export type SettingValue = boolean | number;

export interface PendingChange {
  key: SettingKey;
  value: SettingValue;
  /** When the change applies, in milliseconds. */
  effectiveAt: number;
}

export interface SettingsState<P extends string = string> {
  settings: Settings<P>;
  pending: PendingChange[];
}

export const DEFAULT_COOLING_OFF_HOURS = 24;
export const COOLING_OFF_OPTIONS = [24, 48, 72, 168];

export function sameKey(a: SettingKey, b: SettingKey): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'filter' && b.kind === 'filter') return a.platform === b.platform && a.id === b.id;
  if (a.kind === 'limit' && b.kind === 'limit') return a.platform === b.platform && a.limit === b.limit;
  return true;
}

export function getValue<P extends string>(settings: Settings<P>, key: SettingKey): SettingValue {
  switch (key.kind) {
    case 'filter':
      return settings.platforms[key.platform as P].filters[key.id] ?? true;
    case 'limit':
      return settings.platforms[key.platform as P].limits[key.limit];
    case 'coolingOff':
      return settings.coolingOffHours;
  }
}

function setValue<P extends string>(settings: Settings<P>, key: SettingKey, value: SettingValue): Settings<P> {
  if (key.kind === 'coolingOff') return { ...settings, coolingOffHours: value as number };
  const platform = key.platform as P;
  const current = settings.platforms[platform];
  const next: PlatformSettings =
    key.kind === 'filter'
      ? { ...current, filters: { ...current.filters, [key.id]: value as boolean } }
      : { ...current, limits: { ...current.limits, [key.limit]: value as number } };
  return { ...settings, platforms: { ...settings.platforms, [platform]: next } };
}

/** True when going from `from` to `to` makes Algo less strict. */
export function isLoosening(key: SettingKey, from: SettingValue, to: SettingValue): boolean {
  switch (key.kind) {
    case 'filter':
      return from === true && to === false;
    case 'limit':
      return (to as number) > (from as number);
    case 'coolingOff':
      return (to as number) < (from as number);
  }
}

/** The value the user has asked for: the pending value if there is one, else the current value. */
export function targetValue<P extends string>(state: SettingsState<P>, key: SettingKey): SettingValue {
  const pending = state.pending.find((p) => sameKey(p.key, key));
  return pending ? pending.value : getValue(state.settings, key);
}

export function pendingFor<P extends string>(state: SettingsState<P>, key: SettingKey): PendingChange | undefined {
  return state.pending.find((p) => sameKey(p.key, key));
}

/**
 * Requests a new value. Stricter values apply now and cancel any pending
 * change for the same setting. Looser values wait for the cooling-off period.
 * Asking for the current value cancels a pending change.
 */
export function requestChange<P extends string>(
  state: SettingsState<P>,
  key: SettingKey,
  value: SettingValue,
  now: number,
): SettingsState<P> {
  const others = state.pending.filter((p) => !sameKey(p.key, key));
  const current = getValue(state.settings, key);
  if (value === current) return { settings: state.settings, pending: others };
  if (isLoosening(key, current, value)) {
    const effectiveAt = now + state.settings.coolingOffHours * 3_600_000;
    return { settings: state.settings, pending: [...others, { key, value, effectiveAt }] };
  }
  return { settings: setValue(state.settings, key, value), pending: others };
}

/** Applies every pending change that is due. */
export function settle<P extends string>(state: SettingsState<P>, now: number): SettingsState<P> {
  const due = state.pending.filter((p) => p.effectiveAt <= now);
  if (due.length === 0) return state;
  let settings = state.settings;
  for (const change of [...due].sort((a, b) => a.effectiveAt - b.effectiveAt)) {
    settings = setValue(settings, change.key, change.value);
  }
  return { settings, pending: state.pending.filter((p) => p.effectiveAt > now) };
}
