import { addUsage, DEFAULT_LIMITS, describeUse, emptyUsage, limitStatus, type Limits } from '../limits';

const limits: Limits = { minutesPerDay: 30, refreshesPerDay: 7, postsPerDay: 50 };

describe('defaults', () => {
  it('are 30 minutes, 7 refreshes and 50 posts', () => {
    expect(DEFAULT_LIMITS).toEqual(limits);
  });
});

describe('limitStatus', () => {
  it('is unlocked with no usage', () => {
    expect(limitStatus(limits, emptyUsage())).toEqual({ locked: false, lockedBy: [] });
  });

  it('locks when the time used reaches the limit', () => {
    expect(limitStatus(limits, { ...emptyUsage(), seconds: 30 * 60 - 1 }).locked).toBe(false);
    expect(limitStatus(limits, { ...emptyUsage(), seconds: 30 * 60 })).toEqual({ locked: true, lockedBy: ['time'] });
  });

  it('locks when the posts shown reach the limit', () => {
    expect(limitStatus(limits, { ...emptyUsage(), posts: 49 }).locked).toBe(false);
    expect(limitStatus(limits, { ...emptyUsage(), posts: 50 }).lockedBy).toEqual(['posts']);
  });

  it('lets the last allowed refresh be read and locks on the next one', () => {
    expect(limitStatus(limits, { ...emptyUsage(), refreshes: 7 }).locked).toBe(false);
    expect(limitStatus(limits, { ...emptyUsage(), refreshes: 8 }).lockedBy).toEqual(['refreshes']);
  });

  it('lists every limit that is over', () => {
    const usage = { ...emptyUsage(), seconds: 9999, refreshes: 9, posts: 99 };
    expect(limitStatus(limits, usage).lockedBy).toEqual(['time', 'refreshes', 'posts']);
  });

  it('locks at once when a limit is tightened below the usage', () => {
    const usage = { ...emptyUsage(), seconds: 20 * 60 };
    expect(limitStatus(limits, usage).locked).toBe(false);
    expect(limitStatus({ ...limits, minutesPerDay: 15 }, usage).locked).toBe(true);
  });

  it('unlocks when a loosened limit applies', () => {
    const usage = { ...emptyUsage(), refreshes: 8, hit: ['refreshes' as const] };
    expect(limitStatus({ ...limits, refreshesPerDay: 10 }, usage).locked).toBe(false);
  });
});

describe('addUsage', () => {
  it('adds each kind of usage', () => {
    const { usage } = addUsage(emptyUsage(), { seconds: 5, refreshes: 1, posts: 3, searches: 1 }, limits);
    expect(usage).toMatchObject({ seconds: 5, refreshes: 1, posts: 3, searches: 1 });
  });

  it('nudges once at 80% of a limit', () => {
    let usage = { ...emptyUsage(), seconds: 24 * 60 - 1 };
    let result = addUsage(usage, { seconds: 1 }, limits);
    expect(result.nudge).toEqual(['time']);
    usage = result.usage;
    result = addUsage(usage, { seconds: 1 }, limits);
    expect(result.nudge).toEqual([]);
  });

  it('reports a lock once, and does not also nudge for it', () => {
    let result = addUsage({ ...emptyUsage(), posts: 39 }, { posts: 11 }, limits);
    expect(result.hit).toEqual(['posts']);
    expect(result.nudge).toEqual([]);
    result = addUsage(result.usage, { posts: 1 }, limits);
    expect(result.hit).toEqual([]);
    expect(result.usage.hit).toEqual(['posts']);
  });

  it('does not nudge after a lock was reported', () => {
    const locked = addUsage({ ...emptyUsage(), posts: 49 }, { posts: 1 }, limits).usage;
    expect(locked.nudged).toContain('posts');
  });

  it('does not change the input', () => {
    const usage = emptyUsage();
    addUsage(usage, { seconds: 100 }, limits);
    expect(usage).toEqual(emptyUsage());
  });
});

describe('describeUse', () => {
  it('describes use plainly', () => {
    const usage = { ...emptyUsage(), seconds: 24 * 60 + 30, refreshes: 9, posts: 3 };
    expect(describeUse('time', limits, usage)).toBe('24 of 30 min');
    expect(describeUse('refreshes', limits, usage)).toBe('7 of 7 refreshes');
    expect(describeUse('posts', limits, usage)).toBe('3 of 50 posts');
  });
});
