import type { PlatformDef } from './types';

export const linkedin: PlatformDef = {
  id: 'linkedin',
  name: 'LinkedIn',
  mark: 'in',
  color: '#0A66C2',
  origin: 'https://www.linkedin.com',
  hosts: ['linkedin.com', 'licdn.com', 'accounts.google.com', 'appleid.apple.com'],
  homePath: '/feed/',
  dmPath: '/messaging/',
  loginMatch: '^/(login|uas/login|checkpoint|authwall)',
  routes: [
    { kind: 'dm', match: '^/messaging' },
    { kind: 'feed', match: '^/feed/?(\\?.*)?$' },
    { kind: 'feed', match: '^/(\\?.*)?$', redirect: '/feed/' },
    { kind: 'search', match: '^/search/results/people' },
    // Search shows people and companies only.
    { kind: 'search', match: '^/search/results/(?!people|companies)[^/?]+', redirect: '/search/results/people' },
    { kind: 'search', match: '^/search' },
    { kind: 'blocked', match: '^/(news|learning|games|video|events)/' },
    { kind: 'profile', match: '^/(in|company)/[^/?#]+' },
  ],
  itemSelectors: [
    '.feed-shared-update-v2',
    '[data-urn^="urn:li:activity"]',
    '[data-id^="urn:li:activity"]',
    '[data-urn^="urn:li:aggregate"]',
    '[data-id^="urn:li:aggregate"]',
    '[data-view-name="feed-full-update"]',
    '.feed-item',
  ],
  authorSelectors: [
    '.update-components-actor__meta-link[href]',
    '.update-components-actor__container a[href]',
    '.update-components-header a[href]',
    'a[href*="/in/"]',
    'a[href*="/company/"]',
  ],
  handlePattern: '^/((?:in|company)/[^/?#]+)',
  reservedHandles: [],
  displayPrefix: '',
  manualPrefix: 'in/',
  addPlaceholder: 'in/name or company/name',
  filters: [
    {
      id: 'suggested',
      label: 'Suggested posts',
      hide: [
        '.feed-shared-update-v2:has(.update-components-header__text-view)',
        '.feed-follows-module',
        '.feed-shared-aggregated-content',
      ],
    },
    {
      id: 'promoted',
      label: 'Promoted content',
      hide: [
        '.ad-banner-container',
        '[data-ad-banner]',
        '.feed-shared-update-v2:has(a[href*="/ads/"])',
      ],
    },
    {
      id: 'pymk',
      label: 'People you may know',
      hide: [
        '.mn-pymk-list',
        '[data-view-name="pymk"]',
        '[data-view-name*="cohort"]',
        '.discover-entity-type-card',
        'aside.scaffold-layout__aside',
      ],
      routes: [{ kind: 'blocked', match: '^/mynetwork/(grow|discover|catch-up)' }],
    },
  ],
  importFollows: {
    startPath: '/mynetwork/network-manager/people-follow/following/',
    listMatch: '^/mynetwork/network-manager/people-follow',
    linkSelectors: ['main a[href*="/in/"]', 'main a[href*="/company/"]'],
  },
};
