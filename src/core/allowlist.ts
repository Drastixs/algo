/**
 * Allowlist rules. Pure functions. The same handle rules run inside the web
 * view (see src/engine/engineSource.ts), using the same platform data.
 */

export interface Account {
  /** Normalized handle, for example "@mkbhd", "jack" or "in/jane-doe". */
  handle: string;
  /** Display name, if known. */
  name: string;
  addedAt: number;
}

export interface HandleRules {
  handlePattern: string;
  reservedHandles: string[];
  manualPrefix: string;
}

/** Reads a handle from a URL pathname. Returns null if the path is not an account. */
export function handleFromPath(rules: HandleRules, pathname: string): string | null {
  const match = new RegExp(rules.handlePattern).exec(pathname);
  if (!match || !match[1]) return null;
  let handle: string;
  try {
    handle = decodeURIComponent(match[1]);
  } catch {
    handle = match[1];
  }
  handle = handle.replace(/\/+$/, '').toLowerCase();
  if (!handle || rules.reservedHandles.includes(handle)) return null;
  return handle;
}

/**
 * Reads a handle from what the user typed: a full URL, a path or a bare
 * username, with or without "@".
 */
export function handleFromInput(rules: HandleRules, input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  let path: string;
  const url = /^https?:\/\/[^/]+(\/[^?#]*)/i.exec(text);
  if (url) {
    path = url[1];
  } else if (text.includes('/')) {
    path = '/' + text.replace(/^\/+/, '');
  } else {
    path = '/' + rules.manualPrefix + text.replace(/^@/, '');
  }
  return handleFromPath(rules, path);
}

/** Adds accounts that are not on the list yet. Keeps the order of the list. */
export function addAccounts(list: Account[], additions: Account[]): Account[] {
  const seen = new Set(list.map((a) => a.handle));
  const result = [...list];
  for (const account of additions) {
    if (seen.has(account.handle)) continue;
    seen.add(account.handle);
    result.push(account);
  }
  return result;
}

export function removeAccount(list: Account[], handle: string): Account[] {
  return list.filter((a) => a.handle !== handle);
}
