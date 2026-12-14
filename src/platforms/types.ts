/**
 * A platform is data: URL rules, CSS selectors and account rules. The engine
 * in src/engine applies this data inside the web view. When a platform changes
 * its markup, fix the selectors here, not the engine.
 *
 * Every selector list is applied one selector at a time, so one selector that
 * the web view does not support cannot disable the others.
 */

export type PlatformId = 'youtube' | 'x' | 'linkedin' | 'instagram';

/**
 * How Algo treats a page.
 * - feed: a list of posts. Entering a feed counts as a refresh.
 * - profile: one account's page.
 * - watch: one video. Shown only when its owner is allowed.
 * - search: account search. Needs an active search session.
 * - dm: direct messages. Never counted and never locked.
 * - blocked: never shown.
 * - other: anything else. Posts are still filtered.
 */
export type RouteKind = 'feed' | 'profile' | 'watch' | 'search' | 'dm' | 'blocked' | 'other';

export interface RouteRule {
  kind: RouteKind;
  /** Regular expression source, matched against `pathname + search`. */
  match: string;
  /**
   * If set, Algo replaces the matched part of the path with this value and
   * loads the result. `$1` and similar refer to capture groups.
   */
  redirect?: string;
}

export interface FilterDef {
  id: string;
  label: string;
  /** CSS selectors hidden while the filter is on. */
  hide: string[];
  /** Route rules that apply while the filter is on. They come before the base rules. */
  routes?: RouteRule[];
  /** Elements Algo clicks while the filter is on, for example a "Following" tab. */
  click?: string[];
}

export interface ImportDef {
  /** Page to open first. */
  startPath: string;
  /**
   * Optional. Finds the user's own following page: Algo opens the first link
   * that matches `selector`, with `suffix` added to its path.
   */
  next?: { selector: string; suffix: string };
  /** Regular expression source. Accounts are collected only on matching paths. */
  listMatch: string;
  /** Links to collect on the list page. */
  linkSelectors: string[];
}

export interface PlatformDef {
  id: PlatformId;
  name: string;
  /** Short mark shown in the tab bar. */
  mark: string;
  /** Brand colour for the tab mark. */
  color: string;
  origin: string;
  /** Host suffixes that may load inside the web view. Others open in the browser. */
  hosts: string[];
  homePath: string;
  /** Not set when the platform has no direct messages. */
  dmPath?: string;
  /** Regular expression source for login pages. */
  loginMatch: string;
  /** Checked in order. The first match wins. Unmatched paths are 'other'. */
  routes: RouteRule[];
  /** Elements that are one post. Hidden until Algo confirms the author. */
  itemSelectors: string[];
  /** Links inside a post that point to its author or reposter. The first match of each is checked. */
  authorSelectors: string[];
  /**
   * Regular expression source with one capture group, the account handle,
   * matched against a link's pathname.
   */
  handlePattern: string;
  /** Path segments that look like handles but are app sections. */
  reservedHandles: string[];
  /** Shown before a handle in the UI, for example "@". */
  displayPrefix: string;
  /** Added before a typed handle that has no "/", to make a path. */
  manualPrefix: string;
  addPlaceholder: string;
  /** On watch pages: links to the video owner. */
  pageOwnerSelectors?: string[];
  /** On watch pages: hidden until the owner is confirmed. */
  pageContentSelectors?: string[];
  /** If true, a video opened during a search stays visible after the search ends. */
  keepFoundVideos?: boolean;
  filters: FilterDef[];
  importFollows: ImportDef;
}
