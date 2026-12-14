import { DEFAULT_LIMITS } from '../limits';
import {
  isLoosening,
  pendingFor,
  requestChange,
  settle,
  targetValue,
  type SettingKey,
  type SettingsState,
} from '../settings';

const HOUR = 3_600_000;
const NOW = 1_000_000_000_000;

function state(): SettingsState<'a'> {
  return {
    settings: {
      platforms: { a: { filters: { shorts: true }, limits: { ...DEFAULT_LIMITS } } },
      coolingOffHours: 24,
    },
    pending: [],
  };
}

const shorts: SettingKey = { kind: 'filter', platform: 'a', id: 'shorts' };
const minutes: SettingKey = { kind: 'limit', platform: 'a', limit: 'minutesPerDay' };
const coolingOff: SettingKey = { kind: 'coolingOff' };

describe('isLoosening', () => {
  it('treats showing a hidden item as loosening', () => {
    expect(isLoosening(shorts, true, false)).toBe(true);
    expect(isLoosening(shorts, false, true)).toBe(false);
  });

  it('treats a higher limit as loosening', () => {
    expect(isLoosening(minutes, 30, 31)).toBe(true);
    expect(isLoosening(minutes, 30, 29)).toBe(false);
  });

  it('treats a shorter cooling-off period as loosening', () => {
    expect(isLoosening(coolingOff, 24, 48)).toBe(false);
    expect(isLoosening(coolingOff, 48, 24)).toBe(true);
  });
});

describe('requestChange', () => {
  it('applies a tighter limit at once', () => {
    const next = requestChange(state(), minutes, 20, NOW);
    expect(next.settings.platforms.a.limits.minutesPerDay).toBe(20);
    expect(next.pending).toEqual([]);
  });

  it('applies hiding a filter at once', () => {
    const shown = settle(requestChange(state(), shorts, false, NOW), NOW + 24 * HOUR);
    const next = requestChange(shown, shorts, true, NOW + 25 * HOUR);
    expect(next.settings.platforms.a.filters.shorts).toBe(true);
  });

  it('waits the cooling-off period before a looser limit applies', () => {
    const next = requestChange(state(), minutes, 60, NOW);
    expect(next.settings.platforms.a.limits.minutesPerDay).toBe(30);
    expect(next.pending).toEqual([{ key: minutes, value: 60, effectiveAt: NOW + 24 * HOUR }]);
    expect(targetValue(next, minutes)).toBe(60);
  });

  it('waits before showing a hidden item', () => {
    const next = requestChange(state(), shorts, false, NOW);
    expect(next.settings.platforms.a.filters.shorts).toBe(true);
    expect(pendingFor(next, shorts)?.value).toBe(false);
  });

  it('keeps one pending change per setting, and restarts its wait', () => {
    let next = requestChange(state(), minutes, 60, NOW);
    next = requestChange(next, minutes, 45, NOW + HOUR);
    expect(next.pending).toEqual([{ key: minutes, value: 45, effectiveAt: NOW + 25 * HOUR }]);
  });

  it('cancels a pending change when the current value is asked for', () => {
    let next = requestChange(state(), minutes, 60, NOW);
    next = requestChange(next, minutes, 30, NOW + HOUR);
    expect(next.pending).toEqual([]);
    expect(next.settings.platforms.a.limits.minutesPerDay).toBe(30);
  });

  it('cancels a pending loosening when the setting is tightened', () => {
    let next = requestChange(state(), minutes, 60, NOW);
    next = requestChange(next, minutes, 10, NOW + HOUR);
    expect(next.pending).toEqual([]);
    expect(next.settings.platforms.a.limits.minutesPerDay).toBe(10);
  });

  it('uses the current cooling-off period', () => {
    let next = requestChange(state(), coolingOff, 72, NOW);
    expect(next.settings.coolingOffHours).toBe(72);
    next = requestChange(next, minutes, 60, NOW);
    expect(next.pending[0].effectiveAt).toBe(NOW + 72 * HOUR);
  });

  it('makes a shorter cooling-off period wait under the current period', () => {
    let next = requestChange(state(), coolingOff, 72, NOW);
    next = requestChange(next, coolingOff, 24, NOW);
    expect(next.settings.coolingOffHours).toBe(72);
    expect(next.pending[0].effectiveAt).toBe(NOW + 72 * HOUR);
  });

  it('does not change other pending changes', () => {
    let next = requestChange(state(), minutes, 60, NOW);
    next = requestChange(next, shorts, false, NOW);
    next = requestChange(next, minutes, 30, NOW);
    expect(next.pending.map((p) => p.key)).toEqual([shorts]);
  });
});

describe('settle', () => {
  it('does nothing before the change is due', () => {
    const s = requestChange(state(), minutes, 60, NOW);
    expect(settle(s, NOW + 24 * HOUR - 1)).toBe(s);
  });

  it('applies due changes and keeps the rest', () => {
    let s = requestChange(state(), minutes, 60, NOW);
    s = requestChange(s, shorts, false, NOW + 2 * HOUR);
    const settled = settle(s, NOW + 25 * HOUR);
    expect(settled.settings.platforms.a.limits.minutesPerDay).toBe(60);
    expect(settled.settings.platforms.a.filters.shorts).toBe(true);
    expect(settled.pending.map((p) => p.key)).toEqual([shorts]);
  });
});
