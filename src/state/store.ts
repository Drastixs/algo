/**
 * The app's single store. It holds AppData in memory, notifies React and
 * saves to the device a short time after each change.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { addAccounts, removeAccount, type Account } from '../core/allowlist';
import { addUsage, emptyUsage, limitStatus, type DayUsage, type LimitStatus, type UsageDelta, type UsageResult } from '../core/limits';
import { requestChange, settle, type SettingKey, type SettingValue } from '../core/settings';
import { dayKey } from '../core/time';
import type { PlatformId } from '../platforms';
import { defaultData, migrate, type AppData } from './data';

const STORAGE_KEY = 'algo.data';
const SAVE_DELAY_MS = 800;
export const SEARCH_SESSION_MS = 5 * 60_000;

let data: AppData = defaultData();
let loaded = false;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function set(next: AppData) {
  data = next;
  emit();
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(save, SAVE_DELAY_MS);
}

export async function save(): Promise<void> {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  // Never write before the stored data is read, or it would be replaced.
  if (!loaded) return;
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

/** Reads stored data. If the stored data cannot be read, the app does not start, so nothing is overwritten. */
export async function load(): Promise<void> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  data = settleNow(raw === null ? defaultData() : migrate(JSON.parse(raw)));
  loaded = true;
  emit();
}

function settleNow(d: AppData): AppData {
  const s = settle({ settings: d.settings, pending: d.pending }, Date.now());
  return s.settings === d.settings ? d : { ...d, settings: s.settings, pending: s.pending };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getData(): AppData {
  return data;
}

export function useData(): AppData {
  return useSyncExternalStore(subscribe, getData);
}

export function isLoaded(): boolean {
  return loaded;
}

// Selectors

export function usageFor(d: AppData, platform: PlatformId, now: number): DayUsage {
  return d.usage[dayKey(new Date(now))]?.[platform] ?? emptyUsage();
}

export function statusFor(d: AppData, platform: PlatformId, now: number): LimitStatus {
  return limitStatus(d.settings.platforms[platform].limits, usageFor(d, platform, now));
}

// Actions

export function finishOnboarding() {
  set({ ...data, onboarded: true });
}

/** Applies due cooling-off changes. Call it from time to time. */
export function settlePending() {
  const next = settleNow(data);
  if (next !== data) set(next);
}

export function changeSetting(key: SettingKey, value: SettingValue) {
  const s = requestChange({ settings: data.settings, pending: data.pending }, key, value, Date.now());
  set({ ...data, settings: s.settings, pending: s.pending });
}

export function recordUsage(platform: PlatformId, delta: UsageDelta): UsageResult {
  const now = Date.now();
  const day = dayKey(new Date(now));
  const result = addUsage(usageFor(data, platform, now), delta, data.settings.platforms[platform].limits);
  set({ ...data, usage: { ...data.usage, [day]: { ...data.usage[day], [platform]: result.usage } } });
  return result;
}

export function addToAllowlist(platform: PlatformId, accounts: Account[]) {
  const next = addAccounts(data.allowlists[platform], accounts);
  set({ ...data, allowlists: { ...data.allowlists, [platform]: next } });
}

export function removeFromAllowlist(platform: PlatformId, handle: string) {
  set({ ...data, allowlists: { ...data.allowlists, [platform]: removeAccount(data.allowlists[platform], handle) } });
}

/** Starts a search session unless one is active. */
export function startSearch(platform: PlatformId) {
  const now = Date.now();
  if ((data.searchEndsAt[platform] ?? 0) > now) return;
  set({ ...data, searchEndsAt: { ...data.searchEndsAt, [platform]: now + SEARCH_SESSION_MS } });
  recordUsage(platform, { searches: 1 });
}

export function endSearch(platform: PlatformId) {
  set({ ...data, searchEndsAt: { ...data.searchEndsAt, [platform]: 0 } });
}
