# Kiwoun — ideas and future directions

Brainstorming notes, 2026-11-29. These are proposals, not an implementation plan or a promise that every feature will be adopted. Keep the current extension working independently; investigate the smallest useful changes first.

## 1. Product direction

Kiwoun currently enhances classic Okoun in Kiwi/Chromium using bundled CSS and JavaScript. BokounApp is a native Android reader over Kapybara, with its own presentation, transport and reading-state logic. They solve related problems in different ways.

Kiwoun's advantage is that the original site already provides authentication, HTML rendering, navigation, composers, replies, previews, unread tracking and account operations. Preserve those native features rather than recreating them. Keep the read-only Okounguts dictionary as the boundary for understanding classic Okoun's DOM.

The current browser-extension installation (install a compatible browser, enable extensions/developer mode where required, import a ZIP) is acceptable for enthusiasts but awkward for ordinary Okoun users. Browser support varies: do not assume Vivaldi Android or every Chromium-based browser supports desktop extensions.

Goal: **install one APK, open Kiwoun, sign in using the original Okoun form, and read.** No separate browser configuration, account system, backend or gateway dependency.

## 2. One codebase, two distribution formats

Keep the extension and a potential Android wrapper in this repository, with a single source of truth:

- `okounguts.js`: read-only native DOM dictionary.
- `content.js`: presentation enhancements and reader controls.
- `styles.css`: responsive reader layout and theme.
- Browser manifest and packaging adapter.
- Android wrapper and build adapter, consuming the same assets.

A release could eventually produce both `kiwoun-VERSION.zip` and `kiwoun-VERSION.apk`. Generate/copy Android assets at build time rather than maintaining a second edited copy. Keep versioning and release notes coordinated. The installed extension must remain usable without the Android app.

### Engine options

| Engine | Advantages | Trade-offs |
| --- | --- | --- |
| Android System WebView | Small APK, platform-maintained engine, prior BokounApp experience | Must emulate extension injection/storage; early CSS, isolated execution and feature availability need testing |
| GeckoView | Actual bundled WebExtension support, existing YTMNT wrapper experience, engine behavior controlled by app | Larger APK, Gecko runtime/security updates must ship with app, compatibility testing required |
| Fork Kiwi/Chromium | Familiar engine/extension model | Huge maintenance and security burden; not a sensible first approach |

**Preferred initial experiment: GeckoView.** This is a change from the initial WebView-first suggestion because YTMNT already provides a working Gecko wrapper, built-in extension packaging and development tooling. WebView remains a reasonable fallback if Gecko compatibility, size or lifecycle proves unacceptable.

GeckoView does not make Android background execution unlimited. Its main immediate advantage is real WebExtension support, not an exemption from Android lifecycle rules.

## 3. Reuse from YTMNT

See [ytmnt](https://github.com/hanenashi/ytmnt), especially [handoff.md](https://github.com/hanenashi/ytmnt/blob/main/handoff.md) and the [Gecko module](https://github.com/hanenashi/ytmnt/tree/main/android/gecko).

Potentially reuse or adapt:

- GeckoRuntime / GeckoSession setup and restricted navigation.
- Built-in WebExtension installation and shared-script build pipeline.
- Minimal native messaging, if required.
- Development-only remote debugging and ADB tools.
- Android lifecycle lessons.

YTMNT's documented device tests showed successful background/screen-off **media playback**. Its host uses `suspendMediaWhenInactive(false)`, Gecko media sessions and a native foreground service declared as `mediaPlayback`. These are historical YTMNT results, not Kiwoun test evidence.

Do **not** copy YTMNT's media foreground service, audio tricks or playback-specific settings into Kiwoun to keep a non-media app awake. Android can suspend or terminate the process, and a media playback exemption is not a general-purpose background execution mechanism.

## 4. Minimal Android proof of concept

Start with one Activity and one GeckoView/GeckoSession, using the existing Kiwoun assets as a built-in extension. No Compose reader, custom composer, backend, polling, analytics or broad permissions. Do not port BokounApp's entire architecture.

Verify on a physical phone:

- Classic Okoun login, cookies, logout and login recovery; Cloudflare compatibility.
- Kiwoun's exact host matching, extension identity, storage API and document-start timing; check for vanilla-layout flashes.
- Native posting/reply/preview behavior, inline editor ownership, draft retention and post-submit response URLs. No automated real submissions.
- Favourites, search, pagination, links, images, native forms and file chooser/upload behavior.
- Android Back, external links opening in the user's browser, safe HTTPS/origin handling, popups and downloads as explicitly supported.
- Home, screen-off/on, rotation, process death, network loss and restoration.
- No privileged bridge or extension injection on unrelated sites. No credentials, cookies, private HTML or drafts in logs, fixtures or Git.

A vanilla mode could disable Kiwoun enhancements while retaining the original site/session. Consider how to safely reload only after preserving unsent drafts and avoiding POST resubmission.

Potential compatibility with other Okoun-specific extensions (e.g. OPUc) is interesting, but not guaranteed. Keep it a separate experiment; do not bundle third-party code without permission/license review.

## 5. Session retention and optional keepalive

The owner reports that classic Okoun tends to log users out after inactivity. This gives an Android wrapper another practical purpose besides simplified installation.

Distinguish three independent issues:

1. **Browser/session retention:** preserve page DOM, cookies, scroll position, expanded references and unfinished draft across brief screen-off/background periods where possible. Persist a minimal safe recovery state for process death. A live Gecko process is not required to retain persistent cookies.
2. **Server-side inactivity expiration:** keeping the browser process alive does not itself reset Okoun's server-side session timer.
3. **Absolute expiration / explicit logout:** a periodic request may not extend a hard session lifetime. Explicit logout must stop keepalive; do not silently log users back in or store passwords.

### Evidence-first experiment

Before adding any periodic network requests, establish:

- Whether the observed logout is caused by server inactivity, cookie expiry, browser/session loss or another mechanism.
- The approximate inactivity timeout and whether an ordinary authenticated GET resets it.
- Whether there is an absolute session lifetime.
- A lightweight same-origin authenticated endpoint that genuinely has no account mutations, read-marker changes, unwanted visits or other side effects. GET alone is not proof of safety.
- Whether the endpoint can also report useful favourites/PM metadata without extra requests; verify actual response structure and auth state.
- How it behaves with screen off, Doze, network changes, process death and expired authentication.

Use an explicit owner-authorized test session and compare idle/control and keepalive cases. Do not log raw session cookies or private content. Respect Okoun's rules and server capacity; consult the administrator before enabling automated traffic for distributed users if appropriate.

### Proposed optional setting

**Udržovat přihlášení** (Keep signed in), off by default.

Possible controls: conservative interval, Wi-Fi only, pause on low battery, disable background work entirely. The previously discussed 15-minute interval is only an example and WorkManager's minimum periodic interval, not a verified Okoun requirement or a reliable schedule. Choose the longest interval supported by evidence.

Android WorkManager may be appropriate for deferrable periodic checks, but Android can delay execution substantially during Doze. Test whether a worker can safely use the same authenticated Gecko session/profile without parallel profile ownership or exporting credentials. If it cannot, do not force the architecture. A foreground-resume-only check is a useful fallback.

Keep requests single-flight and bounded; no overlapping checks, aggressive retries, hidden navigation, auto-posts or account changes. Back off on failure, stop on logout/authentication failure, honor server rate limits, and give the user an obvious off switch. Never promise permanent login or exact background timing.

### Optional notifications

If a single safe lightweight authenticated request can both extend the session and obtain metadata, it could optionally provide:

- New activity in favourite clubs.
- New private messages.
- Replies to the user's posts, only if a safe and reliable source exists.
- A local notification or launcher badge (launcher support varies).

Keep notifications independent of keepalive in user settings. No polling initially; no duplicate notifications, no marking messages/posts read just to check them, and avoid private text on the lock screen by default. Use the same request only if evidence proves the endpoint supports all relevant information; do not assume it does.

## 6. Cross-reference BokounApp: ideas for the reader

See [BokounApp README](https://github.com/hanenashi/bokounapp/blob/main/README.md), [knowledge.md](https://github.com/hanenashi/bokounapp/blob/main/knowledge.md), [bookmarking.md](https://github.com/hanenashi/bokounapp/blob/main/bookmarking.md) and [FavoriteAlgorithms.kt](https://github.com/hanenashi/bokounapp/blob/main/app/src/main/java/com/hanenashi/bokounapp/model/FavoriteAlgorithms.kt).

### Quick club switching

A compact favourites drawer accessible from the board toolbar. Potentially include Oblíbené, Aktivní and Historie/recent clubs, with an explicit fetch on opening rather than background polling. Preserve native club/unread destinations and actual classic Okoun unread semantics. Verify that any list-fetching endpoint is non-mutating.

Sorting ideas: native order, activity + new, Czech alphabetical (e.g. Intl.Collator with Czech locale), unread-first where meaningful. Avoid transplanting BokounApp's local unread semantics blindly. Its current 0.9.8 reader distinguishes local read-through from resume position and uses known activity, while classic Okoun has its own server-side unread tracking.

The [Okoun Night review](docs/okounnight-review.md) already documents a similar drawer and Okounguts has row helpers. Reference-only hooks need live verification. Do not copy unlicensed third-party source.

### Reading and navigation

- Compact relative timestamps with full date/time on demand; preserve native links.
- Recent clubs and per-club scroll restoration using stable post IDs and offsets, rather than pixel position alone.
- Optional local reading bookmarks: distinguish resume position, last post read and explicitly saved/important posts. Do not change server unread markers implicitly. Start with simple local metadata; no sync infrastructure initially.
- Fullscreen image viewer, pinch/pan and swipe gallery if the browser's existing behavior is insufficient. Return to the exact reader position.
- Flat expandable reply references inspired by BokounApp's parent avatars. Use an already-loaded referenced post when available; otherwise investigate a bounded explicit native lookup. Preserve the native reference link as a fallback; don't fetch every parent while rendering or duplicate active forms/IDs when showing previews.
- Infinite history is a later, riskier experiment. Require explicit near-edge gestures, one request at a time, deduplication, terminal detection and stable anchors. Check server read/visit side effects before adoption. Native pagination must remain usable.

### Shared design language, not shared runtime

Keep the compact toolbar, warm neutral light palette, dark mode, small avatars, full-width content and flat post hierarchy consistent where it makes sense. Share behavioral contracts and test ideas between Kiwoun and BokounApp, not a forced common Kotlin/JS runtime.

Kiwoun could become the simpler everyday client, while BokounApp remains a richer experimental native reader. This is an open product question, not a decision to retire either project.

## 7. Distribution and maintenance

- Initially use privately distributed APKs for owner/tester trials; ordinary users should not need to configure a browser extension.
- For wider distribution, plan stable Android application ID and release signing, version upgrades that retain cookies/settings, and a simple trustworthy download/update workflow. Sideloading still requires Android's install-from-unknown-sources approval.
- A public download channel can distribute binaries without exposing private source or secrets. Decide hosting and access separately.
- Google Play publication is a separate decision: review current website-wrapper, authorization, privacy and background-execution requirements, and obtain appropriate permission from Okoun's administration.
- Pin a supported GeckoView release and establish regular security updates. Track measured APK size, startup speed, RAM, battery/network use and extension compatibility. Do not publish speculative size or savings as measured facts.

## 8. Suggested order of experiments

1. Preserve the current extension and its existing regression tests.
2. Build the thinnest possible Gecko wrapper using YTMNT's reusable pieces and Kiwoun's unchanged assets wherever possible.
3. Test native Okoun compatibility and safe lifecycle/draft recovery, with background network traffic disabled.
4. Evaluate usability and distribution, including a small signed APK tester workflow.
5. Investigate the real inactivity timeout and safe keepalive endpoint independently of app implementation.
6. Only if justified, prototype opt-in, best-effort background keepalive and separately optional notifications.
7. Choose reader enhancements based on actual daily-use friction; favourites switching and reply references look particularly promising.

Keep all proposals subordinate to the existing [design](docs/design.md), [Okounguts contract](docs/okounguts.md), [operations](docs/operations.md) and [agent instructions](AGENTS.md). Update those documents when decisions become verified behavior. This document records brainstorming, not fresh device tests or changes to the installed extension.
