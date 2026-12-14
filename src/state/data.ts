/**
 * The shape of everything Algo stores on the device, and how stored data is
 * read back. This data belongs to the user: a change to its shape needs a new
 * version and a migration step in `migrate`, with tests.
 */

import type { Account } from '../core/allowlist';
import { DEFAULT_LIMITS, emptyUsage, LIMIT_KINDS, type DayUsage, type LimitKind, type Limits } from '../core/limits';
import {
  COOLING_OFF_OPTIONS,
  DEFAULT_COOLING_OFF_HOURS,
  type PendingChange,
  type PlatformSettings,
  type SettingKey,
  type Settings,
} from '../core/settings';
import { PLATFORMS, PLATFORM_IDS, type PlatformId } from '../platforms';

export const DATA_VERSION = 1;

export interface AppData {
  version: typeof DATA_VERSION;
  onboarded: boolean;
  settings: Settings<PlatformId>;
  pending: PendingChange[];
  allowlists: Record<PlatformId, Account[]>;
  /** Day key to usage per platform. */
  usage: Record<string, Partial<Record<PlatformId, DayUsage>>>;
  /** When the current search session ends, per platform, in milliseconds. */
  searchEndsAt: Partial<Record<PlatformId, number>>;
}

function defaultPlatformSettings(id: PlatformId): PlatformSettings {
  const platform = PLATFORMS.find((p) => p.id === id)!;
  const filters: Record<string, boolean> = {};
  for (const f of platform.filters) filters[f.id] = true;
  return { filters, limits: { ...DEFAULT_LIMITS } };
}

export function defaultData(): AppData {
  const platforms = {} as Record<PlatformId, PlatformSettings>;
  const allowlists = {} as Record<PlatformId, Account[]>;
  for (const id of PLATFORM_IDS) {
    platforms[id] = defaultPlatformSettings(id);
    allowlists[id] = [];
  }
  return {
    version: DATA_VERSION,
    onboarded: false,
    settings: { platforms, coolingOffHours: DEFAULT_COOLING_OFF_HOURS },
    pending: [],
    allowlists,
    usage: {},
    searchEndsAt: {},
  };
}

type Obj = Record<string, unknown>;

function isObj(value: unknown): value is Obj {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function num(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

function readLimits(raw: unknown): Limits {
  const r = isObj(raw) ? raw : {};
  return {
    minutesPerDay: num(r.minutesPerDay, DEFAULT_LIMITS.minutesPerDay),
    refreshesPerDay: num(r.refreshesPerDay, DEFAULT_LIMITS.refreshesPerDay),
    postsPerDay: num(r.postsPerDay, DEFAULT_LIMITS.postsPerDay),
  };
}

function readPlatformSettings(id: PlatformId, raw: unknown): PlatformSettings {
  const defaults = defaultPlatformSettings(id);
  if (!isObj(raw)) return defaults;
  const stored = isObj(raw.filters) ? raw.filters : {};
  const filters: Record<string, boolean> = {};
  // A filter added in a newer version starts hidden (restrictive by default).
  for (const fid of Object.keys(defaults.filters)) {
    filters[fid] = typeof stored[fid] === 'boolean' ? (stored[fid] as boolean) : true;
  }
  return { filters, limits: readLimits(raw.limits) };
}

function readKinds(raw: unknown): LimitKind[] {
  return Array.isArray(raw) ? LIMIT_KINDS.filter((k) => raw.includes(k)) : [];
}

function readUsage(raw: unknown): DayUsage {
  const r = isObj(raw) ? raw : {};
  const empty = emptyUsage();
  return {
    seconds: num(r.seconds, empty.seconds),
    refreshes: num(r.refreshes, empty.refreshes),
    posts: num(r.posts, empty.posts),
    searches: num(r.searches, empty.searches),
    nudged: readKinds(r.nudged),
    hit: readKinds(r.hit),
  };
}

function readAccounts(raw: unknown): Account[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: Account[] = [];
  for (const item of raw) {
    if (!isObj(item) || typeof item.handle !== 'string' || !item.handle || seen.has(item.handle)) continue;
    seen.add(item.handle);
    result.push({
      handle: item.handle,
      name: typeof item.name === 'string' ? item.name : '',
      addedAt: num(item.addedAt, 0),
    });
  }
  return result;
}

function readKey(raw: unknown): SettingKey | null {
  if (!isObj(raw)) return null;
  if (raw.kind === 'coolingOff') return { kind: 'coolingOff' };
  if (typeof raw.platform !== 'string' || !PLATFORM_IDS.includes(raw.platform as PlatformId)) return null;
  if (raw.kind === 'filter' && typeof raw.id === 'string') {
    return { kind: 'filter', platform: raw.platform, id: raw.id };
  }
  if (raw.kind === 'limit' && typeof raw.limit === 'string' && raw.limit in DEFAULT_LIMITS) {
    return { kind: 'limit', platform: raw.platform, limit: raw.limit as keyof Limits };
  }
  return null;
}

function readPending(raw: unknown): PendingChange[] {
  if (!Array.isArray(raw)) return [];
  const result: PendingChange[] = [];
  for (const item of raw) {
    if (!isObj(item)) continue;
    const key = readKey(item.key);
    const value = item.value;
    if (!key || (typeof value !== 'boolean' && typeof value !== 'number')) continue;
    result.push({ key, value, effectiveAt: num(item.effectiveAt, 0) });
  }
  return result;
}

/**
 * Reads stored data of any earlier version. Unknown or damaged fields fall
 * back to defaults; every valid field is kept.
 */
export function migrate(raw: unknown): AppData {
  const data = defaultData();
  if (!isObj(raw)) return data;

  // Version 1 is the first stored version. Future steps go here, in order,
  // for example: if (raw.version === 1) raw = fromV1(raw).

  data.onboarded = raw.onboarded === true;

  const settings = isObj(raw.settings) ? raw.settings : {};
  const platforms = isObj(settings.platforms) ? settings.platforms : {};
  for (const id of PLATFORM_IDS) data.settings.platforms[id] = readPlatformSettings(id, platforms[id]);
  const hours = settings.coolingOffHours;
  if (typeof hours === 'number' && COOLING_OFF_OPTIONS.includes(hours)) data.settings.coolingOffHours = hours;

  data.pending = readPending(raw.pending);

  const allowlists = isObj(raw.allowlists) ? raw.allowlists : {};
  for (const id of PLATFORM_IDS) data.allowlists[id] = readAccounts(allowlists[id]);

  if (isObj(raw.usage)) {
    for (const [day, perPlatform] of Object.entries(raw.usage)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !isObj(perPlatform)) continue;
      const entry: Partial<Record<PlatformId, DayUsage>> = {};
      for (const id of PLATFORM_IDS) if (perPlatform[id] !== undefined) entry[id] = readUsage(perPlatform[id]);
      data.usage[day] = entry;
    }
  }

  if (isObj(raw.searchEndsAt)) {
    for (const id of PLATFORM_IDS) {
      const endsAt = raw.searchEndsAt[id];
      if (typeof endsAt === 'number') data.searchEndsAt[id] = endsAt;
    }
  }

  return data;
}
