import { dayKey, formatClock, formatDuration, lastDays, nextDayStart } from '../time';

describe('time', () => {
  it('makes a local day key', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('finds the start of the next day', () => {
    expect(nextDayStart(new Date(2026, 11, 31, 10).getTime())).toBe(new Date(2027, 0, 1).getTime());
  });

  it('lists recent days, oldest first', () => {
    expect(lastDays(new Date(2026, 2, 2, 12).getTime(), 3)).toEqual(['2026-02-28', '2026-03-01', '2026-03-02']);
  });

  it('formats durations plainly', () => {
    expect(formatDuration(42)).toBe('42 s');
    expect(formatDuration(12 * 60 + 5)).toBe('12 min');
    expect(formatDuration(3600)).toBe('1 h');
    expect(formatDuration(3900)).toBe('1 h 5 min');
  });

  it('formats a countdown', () => {
    expect(formatClock(245_000)).toBe('4:05');
    expect(formatClock(-1)).toBe('0:00');
  });
});
