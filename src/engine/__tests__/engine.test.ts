import { defaultData } from '../../state/data';
import { PLATFORMS } from '../../platforms';
import { instagram } from '../../platforms/instagram';
import { linkedin } from '../../platforms/linkedin';
import { x } from '../../platforms/x';
import { youtube } from '../../platforms/youtube';
import type { PlatformDef } from '../../platforms/types';
import { enginePlatform, engineScript } from '../engine';
import { HELPERS, MAIN } from '../engineSource';

type Classify = (routes: unknown, path: string) => { kind: string; redirect: string | null };
type Handle = (pattern: string, reserved: string[], pathname: string) => string | null;

// The helpers are a script string. This loads them for testing.
const helpers = new Function(`${HELPERS}; return { classify: algoClassify, handle: algoHandle };`)() as {
  classify: Classify;
  handle: Handle;
};

const settings = defaultData().settings.platforms;

function route(p: PlatformDef, path: string, filtersOn = true) {
  const s = filtersOn
    ? settings[p.id]
    : { ...settings[p.id], filters: Object.fromEntries(p.filters.map((f) => [f.id, false])) };
  return helpers.classify(enginePlatform(p, s).routes, path);
}

describe('engine script', () => {
  it('has no characters that break the template string', () => {
    expect(HELPERS + MAIN).not.toMatch(/`|\$\{/);
  });

  it('parses as JavaScript for every platform', () => {
    for (const p of PLATFORMS) {
      const script = engineScript({
        mode: 'browse',
        platform: enginePlatform(p, settings[p.id]),
        allow: [],
        searchEndsAt: 0,
        locked: false,
      });
      // Syntax check only. The script is not run.
      expect(() => new Function(script)).not.toThrow();
    }
  });

  it('has only valid regular expressions in platform data', () => {
    for (const p of PLATFORMS) {
      const sources = [
        p.handlePattern,
        p.loginMatch,
        p.importFollows.listMatch,
        ...p.routes.map((r) => r.match),
        ...p.filters.flatMap((f) => (f.routes ?? []).map((r) => r.match)),
      ];
      for (const s of sources) expect(() => new RegExp(s)).not.toThrow();
    }
  });
});

describe('routes', () => {
  it('sends YouTube home to subscriptions while the home filter is on', () => {
    expect(route(youtube, '/')).toEqual({ kind: 'feed', redirect: '/feed/subscriptions' });
    expect(route(youtube, '/', false).redirect).toBeNull();
  });

  it('classifies YouTube pages', () => {
    expect(route(youtube, '/feed/subscriptions').kind).toBe('feed');
    expect(route(youtube, '/watch?v=abc').kind).toBe('watch');
    expect(route(youtube, '/results?search_query=a').kind).toBe('search');
    expect(route(youtube, '/@mkbhd/videos').kind).toBe('profile');
    expect(route(youtube, '/feed/trending').kind).toBe('blocked');
  });

  it('blocks Shorts only while the Shorts filter is on', () => {
    expect(route(youtube, '/shorts/abc').kind).toBe('blocked');
    expect(route(youtube, '/shorts/abc', false).kind).toBe('other');
  });

  it('keeps X direct messages open and limits search to people', () => {
    expect(route(x, '/messages/123').kind).toBe('dm');
    expect(route(x, '/home').kind).toBe('feed');
    expect(route(x, '/search?q=cats&src=typed')).toEqual({ kind: 'search', redirect: '/search?f=user&q=cats&src=typed' });
    expect(route(x, '/search?q=cats&f=user')).toEqual({ kind: 'search', redirect: null });
    expect(route(x, '/search?f=user&q=cats')).toEqual({ kind: 'search', redirect: null });
    expect(route(x, '/jack').kind).toBe('profile');
    expect(route(x, '/notifications').kind).toBe('other');
    expect(route(x, '/i/trends').kind).toBe('blocked');
  });

  it('limits LinkedIn search to people and companies', () => {
    expect(route(linkedin, '/search/results/all/?keywords=a')).toEqual({
      kind: 'search',
      redirect: '/search/results/people/?keywords=a',
    });
    expect(route(linkedin, '/search/results/people/?keywords=a').redirect).toBeNull();
    expect(route(linkedin, '/search/results/companies/?keywords=a').redirect).toBeNull();
    expect(route(linkedin, '/messaging/thread/1').kind).toBe('dm');
    expect(route(linkedin, '/in/jane').kind).toBe('profile');
  });

  it('always uses the Instagram following feed', () => {
    expect(route(instagram, '/')).toEqual({ kind: 'feed', redirect: '/?variant=following' });
    expect(route(instagram, '/?variant=following').kind).toBe('feed');
    expect(route(instagram, '/direct/inbox/').kind).toBe('dm');
    expect(route(instagram, '/explore/').kind).toBe('blocked');
    expect(route(instagram, '/explore/search/').kind).toBe('search');
    expect(route(instagram, '/reels/').kind).toBe('blocked');
    expect(route(instagram, '/natgeo/').kind).toBe('profile');
  });
});

describe('handles in the engine', () => {
  it('match the app rules', () => {
    expect(helpers.handle(youtube.handlePattern, youtube.reservedHandles, '/@MKBHD')).toBe('@mkbhd');
    expect(helpers.handle(x.handlePattern, x.reservedHandles, '/explore')).toBeNull();
    expect(helpers.handle(linkedin.handlePattern, linkedin.reservedHandles, '/in/a-b/')).toBe('in/a-b');
  });
});
