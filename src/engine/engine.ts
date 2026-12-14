import type { PlatformSettings } from '../core/settings';
import type { ImportDef, PlatformDef, RouteKind, RouteRule } from '../platforms/types';
import { HELPERS, MAIN } from './engineSource';

/** What the engine needs from a platform, with the user's filters applied. */
export interface EnginePlatform {
  id: string;
  name: string;
  homePath: string;
  loginMatch: string;
  routes: RouteRule[];
  itemSelectors: string[];
  authorSelectors: string[];
  handlePattern: string;
  reservedHandles: string[];
  displayPrefix: string;
  pageOwnerSelectors: string[];
  pageContentSelectors: string[];
  keepFoundVideos: boolean;
  /** CSS selectors of every filter that is on. */
  hide: string[];
  /** Elements to click, from every filter that is on. */
  click: string[];
}

export interface EngineConfig {
  mode: 'browse' | 'import';
  platform: EnginePlatform;
  /** Allowlisted handles, normalized. */
  allow: string[];
  /** End of the current search session in milliseconds, or 0. */
  searchEndsAt: number;
  locked: boolean;
  importDef?: ImportDef;
}

export function enginePlatform(p: PlatformDef, settings: PlatformSettings): EnginePlatform {
  const on = p.filters.filter((f) => settings.filters[f.id] !== false);
  return {
    id: p.id,
    name: p.name,
    homePath: p.homePath,
    loginMatch: p.loginMatch,
    routes: [...on.flatMap((f) => f.routes ?? []), ...p.routes],
    itemSelectors: p.itemSelectors,
    authorSelectors: p.authorSelectors,
    handlePattern: p.handlePattern,
    reservedHandles: p.reservedHandles,
    displayPrefix: p.displayPrefix,
    pageOwnerSelectors: p.pageOwnerSelectors ?? [],
    pageContentSelectors: p.pageContentSelectors ?? [],
    keepFoundVideos: p.keepFoundVideos ?? false,
    hide: on.flatMap((f) => f.hide),
    click: on.flatMap((f) => f.click ?? []),
  };
}

/** The full script to run at document start. */
export function engineScript(config: EngineConfig): string {
  return `(function(){var CFG=${JSON.stringify(config)};${HELPERS}${MAIN}})();true;`;
}

/** A script that sends a new config to a running engine. */
export function engineUpdateScript(config: EngineConfig): string {
  return `window.__algo&&window.__algo.update(${JSON.stringify(config)});true;`;
}

export const PAUSE_SCRIPT = 'window.__algo&&window.__algo.pause();true;';

// Messages from the engine.

export interface ImportedAccount {
  handle: string;
  name: string;
}

export type EngineMessage =
  | { t: 'route'; kind: RouteKind; path: string; entry: 'load' | 'push' | 'replace' | 'pop' | 'config' }
  | { t: 'posts'; n: number }
  | { t: 'action'; action: 'search' | 'add' | 'allowlist'; handle: string | null }
  | { t: 'import'; status: 'opening' | 'reading' | 'done' | 'login' | 'failed'; accounts: ImportedAccount[] };

export function parseMessage(data: string): EngineMessage | null {
  try {
    const m: unknown = JSON.parse(data);
    if (typeof m === 'object' && m !== null && typeof (m as { t?: unknown }).t === 'string') {
      return m as EngineMessage;
    }
  } catch {
    // Not a message from the engine.
  }
  return null;
}
