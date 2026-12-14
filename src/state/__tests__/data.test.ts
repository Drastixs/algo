import { PLATFORMS } from '../../platforms';
import { DATA_VERSION, defaultData, migrate } from '../data';

describe('defaultData', () => {
  it('hides every filter on every platform', () => {
    const data = defaultData();
    for (const p of PLATFORMS) {
      for (const f of p.filters) expect(data.settings.platforms[p.id].filters[f.id]).toBe(true);
    }
  });

  it('starts with empty allowlists, no usage and a 24-hour cooling-off', () => {
    const data = defaultData();
    expect(data.version).toBe(DATA_VERSION);
    expect(data.allowlists.youtube).toEqual([]);
    expect(data.usage).toEqual({});
    expect(data.settings.coolingOffHours).toBe(24);
  });
});

describe('migrate', () => {
  it('returns defaults for missing or damaged data', () => {
    expect(migrate(undefined)).toEqual(defaultData());
    expect(migrate('text')).toEqual(defaultData());
    expect(migrate([])).toEqual(defaultData());
  });

  it('keeps everything in valid version 1 data', () => {
    const data = defaultData();
    data.onboarded = true;
    data.settings.platforms.x.filters.trends = false;
    data.settings.platforms.youtube.limits.minutesPerDay = 15;
    data.settings.coolingOffHours = 72;
    data.allowlists.youtube = [{ handle: '@mkbhd', name: 'MKBHD', addedAt: 5 }];
    data.pending = [{ key: { kind: 'limit', platform: 'x', limit: 'postsPerDay' }, value: 80, effectiveAt: 9 }];
    data.usage['2026-12-14'] = {
      youtube: { seconds: 60, refreshes: 2, posts: 7, searches: 1, nudged: ['time'], hit: [] },
    };
    data.searchEndsAt = { x: 123 };
    expect(migrate(JSON.parse(JSON.stringify(data)))).toEqual(data);
  });

  it('adds a filter that is new in this version as hidden', () => {
    const raw = JSON.parse(JSON.stringify(defaultData()));
    delete raw.settings.platforms.youtube.filters.comments;
    raw.settings.platforms.youtube.filters.shorts = false;
    const data = migrate(raw);
    expect(data.settings.platforms.youtube.filters.comments).toBe(true);
    expect(data.settings.platforms.youtube.filters.shorts).toBe(false);
  });

  it('drops filters that no longer exist', () => {
    const raw = JSON.parse(JSON.stringify(defaultData()));
    raw.settings.platforms.x.filters.removedFilter = false;
    expect(migrate(raw).settings.platforms.x.filters).not.toHaveProperty('removedFilter');
  });

  it('replaces invalid values with defaults and keeps valid ones', () => {
    const raw = {
      settings: {
        platforms: { youtube: { limits: { minutesPerDay: -5, refreshesPerDay: 3, postsPerDay: 'x' } } },
        coolingOffHours: 1,
      },
      allowlists: { x: [{ handle: 'jack' }, { handle: 'jack' }, { name: 'no handle' }, null] },
      usage: { 'not-a-day': {}, '2026-12-01': { x: { seconds: 'bad', posts: 3, hit: ['posts', 'other'] } } },
      pending: [{ key: { kind: 'limit', platform: 'nowhere', limit: 'postsPerDay' }, value: 1, effectiveAt: 1 }],
    };
    const data = migrate(raw);
    expect(data.settings.platforms.youtube.limits).toEqual({ minutesPerDay: 30, refreshesPerDay: 3, postsPerDay: 50 });
    expect(data.settings.coolingOffHours).toBe(24);
    expect(data.allowlists.x).toEqual([{ handle: 'jack', name: '', addedAt: 0 }]);
    expect(Object.keys(data.usage)).toEqual(['2026-12-01']);
    expect(data.usage['2026-12-01'].x).toMatchObject({ seconds: 0, posts: 3, hit: ['posts'] });
    expect(data.pending).toEqual([]);
  });
});
