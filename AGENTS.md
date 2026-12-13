# AGENTS.md

Guidance for any agent working in this repository. Read it fully before making a change.

## What Algo is

Algo is a free, open-source mobile app that gives people the benefits of social media without the drawbacks. It wraps the web version of each platform in an embedded web view, strips out everything designed to keep you scrolling, and enforces limits the user has set for themselves.

Inside Algo you see content from the accounts you have chosen, and nothing else. No recommendations, no "for you" feed, no engagement bait. Each platform still looks and feels like its own app.

## Operating context

Algo is a live product used every day by thousands of people. They are logged into their real accounts inside it and rely on it to keep their social media use intentional.

Work accordingly:

- A broken filter means a user sees the feed they installed Algo to avoid. Treat it as a serious regression.
- A broken limit or lock removes the one thing the user asked Algo to hold firm on.
- Persisted settings, allowlists and statistics belong to users. Never lose, reset or corrupt them. Any change to a stored shape needs a migration.
- Sessions are real. Never log users out, clear cookies or touch credentials as a side effect.
- Ship nothing half finished. If a feature is not complete and polished, it does not go in.

## Who it is for

Anyone who wants to keep using social media but on their own terms. After a month with Algo, a user should spend less time on social media, spend that time intentionally, and feel in control of what they see.

## Product principles

1. **Guardrail first, tool second.** Algo is configurable, but it holds the line once the user has drawn it. Limits must not be trivially bypassed.
2. **Restrictive by default.** A fresh install hides almost everything. Users opt in to more, never out of less.
3. **Feels native.** Inside a platform tab, the experience should be nearly indistinguishable from that platform's own app. Algo's own UI stays out of the way.
4. **Highly configurable, minimal surface.** Every filter and limit can be toggled, but settings stay simple, consistent and easy to scan.
5. **Local only.** Everything stays on the device. No Algo account, no server, no analytics, no tracking.
6. **Honest about time.** Screen time is always obvious and presented plainly.
7. **No gamification.** No streaks, badges, scores or rewards.
8. **Simple, well built.** Prefer the simplest implementation a careful senior developer would be proud of.

## Core behaviour

### Allowlist

- Each platform has an allowlist of accounts or channels, stored in Algo.
- Only content from allowlisted accounts is shown: posts, reposts, videos.
- An "Import follows" action pulls the user's existing follows or subscriptions from the platform as a convenience. The user picks which to add. The allowlist in Algo is the source of truth.

### Filters

Hidden by default on every platform: recommendation feeds, suggested accounts, trending sections, and any content from accounts not on the allowlist.

Each filter is an individual toggle. Platform defaults:

| Platform | Hidden by default |
| --- | --- |
| YouTube | Home feed, recommendations, Shorts, comments, like and dislike counts |
| X | "For you" feed, trends, suggested accounts, engagement counts |
| LinkedIn | Suggested posts, promoted content, "people you may know" |
| Instagram | Explore, Reels feed, suggested posts |

### Allowed actions

- Posting, replying and reacting are allowed.
- Direct messages are always allowed and **never count towards any limit**.
- Content shared in a DM from an account that is not on the allowlist stays hidden.
- Search is limited to finding accounts by username and viewing that account's content. A search session is capped at five minutes. YouTube may allow longer viewing of the found content because it is long form, but the search itself stays limited.

### Limits

- Limits are per platform: refreshes per day (default 7), posts shown before lock, and time per day.
- As the user approaches a limit, Algo nudges them (default at 80%).
- When the limit is hit, the platform is hard locked until the limit resets. DMs remain reachable.
- Tightening a limit or filter applies immediately.
- Loosening a limit or filter takes effect after a cooling-off period (default 24 hours).

### Statistics

- Screen time per platform and in total, always easy to see.
- Basic counts such as refreshes used and limits hit.
- Neutral presentation. No judgement, no rewards.

## Platforms

Priority order: **YouTube, X, LinkedIn, Instagram.** Build and polish in that order. Do not start a platform until the one before it is solid.

Target OS: **Android first.** iOS follows; keep code portable and avoid Android-only shortcuts where a cross-platform option is equally simple.

## Architecture

- React Native, TypeScript.
- One embedded web view per platform, loading that platform's web UI.
- A bottom navigation bar switches between platforms, with access to statistics and settings.
- Filtering is done by CSS and JavaScript injected into the web view. Algo does not use platform APIs.
- Native shell owns: navigation, allowlists, limits, lock screen, cooling-off, statistics, settings.
- All state is stored on the device.

### Structure rules

- Each platform is a self-contained module: its URL rules, filter definitions, allowlist extraction and import logic. Adding a platform must not require changes to another platform.
- Filter definitions are data (selectors and rules) kept separate from the engine that applies them, so they can be fixed quickly when a platform changes its markup.
- Limit, lock and cooling-off logic is platform-agnostic, pure and unit tested.

### Fail closed

Platforms change their markup without warning. When a filter cannot confirm that content is allowed, hide it. Showing too little is a bug; showing a recommendation feed is a failure of the product.

## Engineering standards

- Keep it simple. No speculative abstractions, no unused options, no dependencies added for convenience.
- Match existing patterns and naming. Consistency matters more than personal preference.
- Type everything. No `any` without a comment explaining why.
- Test limit, lock, cooling-off and allowlist logic. Test migrations of stored data.
- Small, focused changes. One concern per change, with a clear description.
- UI is minimal and consistent: one spacing scale, one type scale, one set of components. Respect system dark and light mode.
- Performance matters. Tab switches are instant, web views keep their state, and injected scripts must not cause visible flicker of hidden content.

## Never

- Add ads, analytics, telemetry or any network call of Algo's own.
- Add social features, accounts or a backend.
- Read, store or transmit user credentials. Login happens inside the platform's own web page.
- Add a merged cross-platform feed.
- Add gamification.
- Count DMs towards a limit.
- Provide a quick bypass for a lock or a cooling-off period.
- Reset or discard user data.

## Definition of done

A change is done when:

1. It works on a real Android device, logged into a real account.
2. No hidden content flashes into view on load, navigation or scroll.
3. Limits, locks and cooling-off still behave exactly as specified above.
4. Existing user data survives an upgrade from the previous version.
5. Tests pass and new logic is tested.
6. The UI matches the rest of the app and nothing is left unfinished.

## Open decisions

Ask before building these; do not guess.

- Notifications: Algo will have its own, and platform notification integration will come later. Design not settled.
- Default values for "posts shown before lock" and "time per day".
- How "Import follows" reads the follow list on each platform.
- iOS port timing and distribution.
- Licence.
