import type { PlatformDef } from './types';

export const instagram: PlatformDef = {
  id: 'instagram',
  name: 'Instagram',
  mark: 'IG',
  color: '#E1306C',
  origin: 'https://www.instagram.com',
  hosts: ['instagram.com', 'cdninstagram.com', 'facebook.com', 'fbcdn.net'],
  homePath: '/?variant=following',
  dmPath: '/direct/inbox/',
  loginMatch: '^/accounts/(login|emailsignup)',
  routes: [
    { kind: 'dm', match: '^/direct' },
    { kind: 'feed', match: '^/\\?(.*&)?variant=following' },
    // The default home feed is algorithmic. Always use the following feed.
    { kind: 'feed', match: '^/(\\?.*)?$', redirect: '/?variant=following' },
    { kind: 'search', match: '^/explore/search' },
    { kind: 'other', match: '^/(accounts|p|reel|stories)/' },
    { kind: 'profile', match: '^/[A-Za-z0-9._]{1,30}/?(\\?.*)?$' },
  ],
  itemSelectors: ['article'],
  authorSelectors: ['header a[href^="/"]', 'a[href^="/"][role="link"]'],
  handlePattern: '^/([A-Za-z0-9._]{1,30})/?$',
  reservedHandles: [
    'explore', 'reels', 'reel', 'direct', 'p', 'accounts', 'stories', 'tv',
    'about', 'legal', 'developer', 'challenge', 'emails', 'web', 'nametag',
    'session', 'oauth', 'privacy', 'terms', 'notifications', 'create',
  ],
  displayPrefix: '@',
  manualPrefix: '',
  addPlaceholder: '@username',
  filters: [
    {
      id: 'explore',
      label: 'Explore',
      hide: ['a[href="/explore/"]'],
      routes: [{ kind: 'blocked', match: '^/explore/(?!search)' }],
    },
    {
      id: 'reels',
      label: 'Reels feed',
      hide: ['a[href="/reels/"]'],
      routes: [{ kind: 'blocked', match: '^/reels/' }],
    },
    {
      id: 'suggested',
      label: 'Suggested posts',
      hide: ['a[href^="/explore/people"]', 'div:has(> div > a[href^="/explore/people"])'],
      routes: [{ kind: 'blocked', match: '^/explore/people' }],
    },
  ],
  importFollows: {
    startPath: '/accounts/edit/',
    next: { selector: 'a[href^="/"]:has(img[alt*="profile picture" i])', suffix: '/following/' },
    listMatch: '^/[A-Za-z0-9._]{1,30}/following',
    linkSelectors: ['div[role="dialog"] a[href^="/"]', 'main a[href^="/"]'],
  },
};
