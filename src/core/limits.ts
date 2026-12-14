/**
 * Daily limits. Pure functions, platform-agnostic.
 *
 * - Time locks when the time used reaches the limit.
 * - Posts lock when the posts shown reach the limit.
 * - Refreshes lock when the user starts one more refresh than the limit
 *   allows. The last allowed refresh can still be read.
 */

export type LimitKind = 'time' | 'refreshes' | 'posts';

export const LIMIT_KINDS: readonly LimitKind[] = ['time', 'refreshes', 'posts'];

export interface Limits {
  minutesPerDay: number;
  refreshesPerDay: number;
  postsPerDay: number;
}

export interface DayUsage {
  seconds: number;
  refreshes: number;
  posts: number;
  searches: number;
  /** Limits that already sent a nudge today. */
  nudged: LimitKind[];
  /** Limits that already locked the platform today. */
  hit: LimitKind[];
}

export const DEFAULT_LIMITS: Limits = {
  minutesPerDay: 30,
  refreshesPerDay: 7,
  postsPerDay: 50,
};

/** Nudge when this fraction of a limit is used. */
export const NUDGE_AT = 0.8;

export function emptyUsage(): DayUsage {
  return { seconds: 0, refreshes: 0, posts: 0, searches: 0, nudged: [], hit: [] };
}

function usedAndLimit(kind: LimitKind, limits: Limits, usage: DayUsage): [number, number] {
  switch (kind) {
    case 'time':
      return [usage.seconds, limits.minutesPerDay * 60];
    case 'refreshes':
      return [usage.refreshes, limits.refreshesPerDay];
    case 'posts':
      return [usage.posts, limits.postsPerDay];
  }
}

export function isOver(kind: LimitKind, limits: Limits, usage: DayUsage): boolean {
  const [used, limit] = usedAndLimit(kind, limits, usage);
  return kind === 'refreshes' ? used > limit : used >= limit;
}

function isNear(kind: LimitKind, limits: Limits, usage: DayUsage): boolean {
  const [used, limit] = usedAndLimit(kind, limits, usage);
  return used >= limit * NUDGE_AT;
}

export interface LimitStatus {
  locked: boolean;
  /** The limits that cause the lock, in LIMIT_KINDS order. */
  lockedBy: LimitKind[];
}

export function limitStatus(limits: Limits, usage: DayUsage): LimitStatus {
  const lockedBy = LIMIT_KINDS.filter((k) => isOver(k, limits, usage));
  return { locked: lockedBy.length > 0, lockedBy };
}

export interface UsageDelta {
  seconds?: number;
  refreshes?: number;
  posts?: number;
  searches?: number;
}

export interface UsageResult {
  usage: DayUsage;
  /** Limits that reached the nudge level with this change, once per day each. */
  nudge: LimitKind[];
  /** Limits that locked the platform with this change, once per day each. */
  hit: LimitKind[];
}

/** Adds usage. Returns the new usage and the nudges and locks it causes. */
export function addUsage(usage: DayUsage, delta: UsageDelta, limits: Limits): UsageResult {
  const next: DayUsage = {
    ...usage,
    seconds: usage.seconds + (delta.seconds ?? 0),
    refreshes: usage.refreshes + (delta.refreshes ?? 0),
    posts: usage.posts + (delta.posts ?? 0),
    searches: usage.searches + (delta.searches ?? 0),
  };
  const hit = LIMIT_KINDS.filter((k) => !usage.hit.includes(k) && isOver(k, limits, next));
  const nudge = LIMIT_KINDS.filter(
    (k) => !usage.nudged.includes(k) && !hit.includes(k) && !isOver(k, limits, next) && isNear(k, limits, next),
  );
  next.hit = hit.length ? [...usage.hit, ...hit] : usage.hit;
  next.nudged = nudge.length || hit.length ? [...new Set([...usage.nudged, ...nudge, ...hit])] : usage.nudged;
  return { usage: next, nudge, hit };
}

/** Plain description of one limit's use, for example "24 of 30 min". */
export function describeUse(kind: LimitKind, limits: Limits, usage: DayUsage): string {
  switch (kind) {
    case 'time':
      return `${Math.floor(usage.seconds / 60)} of ${limits.minutesPerDay} min`;
    case 'refreshes':
      return `${Math.min(usage.refreshes, limits.refreshesPerDay)} of ${limits.refreshesPerDay} refreshes`;
    case 'posts':
      return `${Math.min(usage.posts, limits.postsPerDay)} of ${limits.postsPerDay} posts`;
  }
}
