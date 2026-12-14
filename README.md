# Algo

Social media, without the feed that owns you.

Algo is a free, open-source mobile app that lets you use YouTube, X, LinkedIn and Instagram on your own terms. You choose the accounts you want to see. Algo shows you their content and removes everything built to keep you scrolling.

## Why

Social media is useful. It is also designed to take more of your time than you meant to give. Algo keeps the useful part: the people and channels you chose to follow. It drops the recommendations, the endless feed and the engagement bait, and it holds you to the limits you set.

## How it works

Algo wraps each platform's web version in an embedded web view and filters what is displayed. Each platform keeps its familiar look and feel. A bottom navigation bar lets you move between platforms, your statistics and your settings.

Algo does not use platform APIs and has no server. You log in on the platform's own page, inside the app.

## Features

- **Allowlist per platform.** See posts, reposts and videos only from accounts you have chosen. Import your existing follows and pick from them.
- **Filters.** Recommendations, suggested accounts, trends, comments and counts are hidden by default. Each can be toggled.
- **Limits.** Cap refreshes per day, posts shown and time spent, per platform.
- **Nudge, then lock.** Algo warns you as you approach a limit and locks the platform when you reach it.
- **Cooling-off.** Tightening a setting applies at once. Loosening one takes effect after a waiting period.
- **Messages stay open.** Direct messages never count towards a limit.
- **Limited search.** Find accounts by username and view their content, within a short time cap.
- **Clear screen time.** Simple statistics, shown plainly. No streaks, no scores.

## Platforms

In order of priority:

1. YouTube
2. X
3. LinkedIn
4. Instagram

## Privacy

- Everything stays on your device.
- No Algo account.
- No analytics, tracking or ads.
- Algo never reads or stores your passwords.

## Status

Early development. Android first, installed by sideloading. iOS will follow.

## Tech

React Native and TypeScript, with one embedded web view per platform and injected CSS and JavaScript for filtering.

## Development

Algo is an Expo (React Native) app in TypeScript.

```bash
npm install
npm test            # unit tests: limits, cooling-off, allowlist, migrations, filter engine
npm run typecheck
npx expo lint
npm run android     # build and install a development build on a connected device
```

To make an APK to sideload: `npx expo prebuild -p android`, then `cd android && ./gradlew assembleRelease`.

### Layout

| Path | What it holds |
| --- | --- |
| `src/platforms/` | One file per platform: URL rules, filter selectors, account rules, import steps. Pure data. |
| `src/engine/` | The script injected into each web view. It applies the platform data, hides posts until their author is confirmed and reports routes and posts shown. |
| `src/core/` | Platform-agnostic, pure logic: limits, cooling-off, allowlist, time. |
| `src/state/` | The stored data shape, its migration and the app store. |
| `src/screens/`, `src/ui/` | The native shell: tabs, lock screen, statistics, settings, allowlist and import. |

When a platform changes its markup, fix the selectors in `src/platforms/`. The engine does not need to change.

## Contributing

Algo is open source and contributions are welcome. Read [AGENTS.md](AGENTS.md) first: it defines the product principles, the behaviour that must not change and the standard every change is held to.

## Licence

Open source. Licence to be confirmed.
