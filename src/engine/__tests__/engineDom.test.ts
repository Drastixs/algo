/**
 * Runs the real engine script in a DOM, one fresh window per test.
 */
import { JSDOM } from 'jsdom';

import { defaultData } from '../../state/data';
import { x } from '../../platforms/x';
import { enginePlatform, engineScript, type EngineConfig, type EngineMessage } from '../engine';

const FEED = `
  <main>
    <article data-testid="tweet" id="allowed">
      <div data-testid="User-Name"><a href="/jack">Jack</a></div>
    </article>
    <article data-testid="tweet" id="other">
      <div data-testid="User-Name"><a href="/stranger">Stranger</a></div>
    </article>
    <article data-testid="tweet" id="repost">
      <a href="/jack"><span data-testid="socialContext">Jack reposted</span></a>
      <div data-testid="User-Name"><a href="/someone">Someone</a></div>
    </article>
    <article data-testid="tweet" id="no-author"></article>
  </main>`;

function start(path: string, overrides: Partial<EngineConfig> = {}, body = FEED) {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>${body}</body></html>`, {
    url: 'https://x.com' + path,
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
  const messages: EngineMessage[] = [];
  const win = dom.window as unknown as Window & { ReactNativeWebView: { postMessage: (m: string) => void } };
  win.ReactNativeWebView = { postMessage: (m: string) => messages.push(JSON.parse(m)) };
  const config: EngineConfig = {
    mode: 'browse',
    platform: enginePlatform(x, defaultData().settings.platforms.x),
    allow: ['jack'],
    searchEndsAt: 0,
    locked: false,
    ...overrides,
  };
  dom.window.eval(engineScript(config));
  const doc = dom.window.document;
  return { dom, doc, messages, html: doc.documentElement };
}

const ok = (doc: Document, id: string) => doc.getElementById(id)!.hasAttribute('data-algo-ok');

describe('engine in a page', () => {
  it('hides posts until their author is confirmed, with a style added at start', () => {
    const { doc, dom } = start('/home');
    const css = doc.getElementById('algo-style')!.textContent!;
    expect(css).toContain('article[data-testid="tweet"]:not([data-algo-ok]){display:none!important}');
    expect(ok(doc, 'allowed')).toBe(true);
    expect(ok(doc, 'repost')).toBe(true);
    expect(ok(doc, 'other')).toBe(false);
    expect(ok(doc, 'no-author')).toBe(false);
    dom.window.close();
  });

  it('reports the route on load', () => {
    const { messages, html, dom } = start('/home');
    expect(messages[0]).toEqual({ t: 'route', kind: 'feed', path: '/home', entry: 'load' });
    expect(html.getAttribute('data-algo-route')).toBe('feed');
    dom.window.close();
  });

  it('reports route changes made by the page', () => {
    const { dom, messages } = start('/home');
    dom.window.history.pushState({}, '', '/messages');
    expect(messages.at(-1)).toMatchObject({ t: 'route', kind: 'dm', entry: 'push' });
    dom.window.close();
  });

  it('covers the profile of an account that is not allowed', () => {
    const { doc, html, dom } = start('/stranger', {}, '');
    expect(html.hasAttribute('data-algo-cover')).toBe(true);
    expect(doc.getElementById('algo-notice')!.textContent).toContain('@stranger is not on your allowlist');
    dom.window.close();
  });

  it('shows all posts on that profile during a search', () => {
    const { doc, html, dom } = start('/stranger', { searchEndsAt: Date.now() + 60_000 });
    expect(html.hasAttribute('data-algo-cover')).toBe(false);
    expect(ok(doc, 'other')).toBe(true);
    dom.window.close();
  });

  it('asks before a search starts', () => {
    const { doc, messages, dom } = start('/search?f=user&q=cats', {}, '');
    const button = [...doc.querySelectorAll('#algo-notice button')].find((b) => b.textContent!.includes('Start'));
    (button as HTMLButtonElement).click();
    expect(messages.at(-1)).toEqual({ t: 'action', action: 'search', handle: null });
    dom.window.close();
  });

  it('explains an empty allowlist on the feed', () => {
    const { doc, dom } = start('/home', { allow: [] });
    expect(doc.getElementById('algo-notice')!.textContent).toContain('Choose who to see');
    expect(ok(doc, 'allowed')).toBe(false);
    dom.window.close();
  });

  it('marks the page as locked', () => {
    const { html, dom } = start('/home', { locked: true });
    expect(html.hasAttribute('data-algo-locked')).toBe(true);
    dom.window.close();
  });

  it('applies a new config at once, without a reload', () => {
    const { doc, dom } = start('/home');
    const win = dom.window as unknown as { __algo: { update: (c: EngineConfig) => void } };
    win.__algo.update({
      mode: 'browse',
      platform: enginePlatform(x, defaultData().settings.platforms.x),
      allow: ['stranger'],
      searchEndsAt: 0,
      locked: false,
    });
    expect(ok(doc, 'allowed')).toBe(false);
    expect(ok(doc, 'other')).toBe(true);
    dom.window.close();
  });

  it('counts each shown post once, and none in messages', async () => {
    const feed = start('/home');
    await new Promise((r) => setTimeout(r, 1100));
    expect(feed.messages.filter((m) => m.t === 'posts')).toEqual([{ t: 'posts', n: 2 }]);
    feed.dom.window.close();

    const dm = start('/messages');
    await new Promise((r) => setTimeout(r, 1100));
    expect(dm.messages.filter((m) => m.t === 'posts')).toEqual([]);
    dm.dom.window.close();
  });
});
