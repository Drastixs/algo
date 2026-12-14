import type { PlatformDef } from './types';

export const x: PlatformDef = {
  id: 'x',
  name: 'X',
  mark: 'X',
  color: '#6B7079',
  origin: 'https://x.com',
  hosts: ['x.com', 'twitter.com', 'twimg.com', 'accounts.google.com', 'appleid.apple.com'],
  homePath: '/home',
  dmPath: '/messages',
  loginMatch: '^/(i/flow/login|login)',
  routes: [
    { kind: 'dm', match: '^/(messages|i/chat)' },
    { kind: 'feed', match: '^/home' },
    // Search shows people only.
    { kind: 'search', match: '^/search\\?(?!(.*&)?f=user(&|$))', redirect: '/search?f=user&' },
    { kind: 'search', match: '^/(search|explore)' },
    { kind: 'blocked', match: '^/i/(trends|connect_people|topics|grok|jf)' },
    { kind: 'other', match: '^/(notifications|settings|compose|i)(/|\\?|$)' },
    { kind: 'profile', match: '^/[A-Za-z0-9_]{1,15}(/(with_replies|media))?/?(\\?.*)?$' },
  ],
  itemSelectors: ['article[data-testid="tweet"]', 'article[role="article"]'],
  authorSelectors: [
    '[data-testid="User-Name"] a[href]',
    'a[href]:has([data-testid="socialContext"])',
    '[data-testid="socialContext"] a[href]',
  ],
  handlePattern: '^/([A-Za-z0-9_]{1,15})(?:/|$)',
  reservedHandles: [
    'home', 'explore', 'search', 'notifications', 'messages', 'i', 'settings',
    'compose', 'login', 'logout', 'signup', 'tos', 'privacy', 'jobs', 'hashtag',
    'intent', 'share', 'account', 'communities', 'lists', 'bookmarks', 'premium',
  ],
  displayPrefix: '@',
  manualPrefix: '',
  addPlaceholder: '@username',
  filters: [
    {
      id: 'forYou',
      label: '“For you” feed',
      hide: ['html[data-algo-route="feed"] [data-testid="ScrollSnap-List"] > div:first-child'],
      click: ['html[data-algo-route="feed"] [data-testid="ScrollSnap-List"] > div:nth-child(2) [role="tab"][aria-selected="false"]'],
    },
    {
      id: 'trends',
      label: 'Trends',
      hide: [
        '[aria-label^="Timeline: Trending"]',
        '[aria-label^="Timeline: Explore"]',
        '[data-testid="trend"]',
        '[data-testid="sidebarColumn"] section',
      ],
      routes: [{ kind: 'blocked', match: '^/explore/tabs' }],
    },
    {
      id: 'suggested',
      label: 'Suggested accounts',
      hide: [
        'html:not([data-algo-route="search"]) [data-testid="cellInnerDiv"]:has([data-testid="UserCell"])',
        '[aria-label="Who to follow"]',
        '[aria-label="Relevant people"]',
      ],
    },
    {
      id: 'counts',
      label: 'Engagement counts',
      hide: [
        '[data-testid="app-text-transition-container"]',
        'a[href$="/analytics"]',
        'a[href$="/verified_followers"]',
        'a[href$="/followers"]',
      ],
    },
  ],
  importFollows: {
    startPath: '/home',
    next: { selector: 'a[data-testid="AppTabBar_Profile_Link"]', suffix: '/following' },
    listMatch: '^/[A-Za-z0-9_]{1,15}/following',
    linkSelectors: ['[data-testid="UserCell"] a[href^="/"]'],
  },
};
