# Kiwoun header and menu brainstorming

Discussion notes for a possible redesign of the classic Okoun extension. The
current layout is documented in [docs/design.md](docs/design.md). This proposal
focuses on the space above the content, the path to everyday actions, and the
code findings that came up in the review.

## What prompted this

The Pixel 10a screenshot and desktop Chrome both showed the Kiwoun homepage,
with **Menu a hledání**, **Účet**, and **Čtení** occupying separate rows. At a
374 CSS px wide viewport, the desktop header measured about 200 CSS px with
the reading size set to 18 px. The Pixel was set to 13 px, which explained much
of the apparent size difference. Chrome was then set to 13 px as well. The
200 px measurement describes the earlier desktop configuration.

The homepage and club page use different layouts today. The homepage keeps
the native header with full-width disclosures. A club already gets the compact
Kiwoun toolbar, but its overflow mixes club actions, reading settings, native
navigation, and account controls. Some actions then open a second disclosure
or panel. This gives us two places to improve: trim the closed homepage header
and simplify what happens after opening a menu.

## Starting direction: One menu

Use the same toolbar pattern on the homepage and club pages. Aim for about
48 CSS px of closed header at normal UI scale, with touch targets around 44 px.
At 13 px, the homepage should put **Aktuální diskuse** near the header, allowing
for any native welcome or status message. On a club page, the first content
should follow the toolbar and any native result message. Let large text and
accessibility settings take the space they need.

```text
Home     Okoun                              [★] [⋯]
Club     Club title                      [★] [✎] [⋯]

★  Oblíbené kluby    ✎  Napsat příspěvek    ⋯  Menu
```

- **Title.** Keep the native Okoun home link on the homepage and the native
  club-title link on club pages. Truncate a long title visually when space is
  tight and keep its full accessible name. Include **Úvod Okounu** in the club
  menu so the way home stays obvious.
- **Favourites.** Give the existing drawer a star instead of a back chevron.
  It is a club switcher and should look like one, particularly when a club has
  no useful browsing history. Show it on home and club pages where the native
  favourites destination exists. Keep the full favourites page, separate
  unread links, filtering and saved sort order. Fetch on open as today.
- **Compose.** Keep the pencil as a direct club action wherever the native
  composer is available. Open the existing form and preserve any draft.
- **Menu.** Keep the menu trigger in the same place on both routes. Open a
  labeled panel beneath the toolbar. Show a short list of actions, then use
  that panel for the selected view.
- **Reading size.** Size toolbar controls independently of the post font. A
  13 px reading preference should affect reading, while the menu remains easy
  to see and tap. Keep the saved font size, exact input, theme and unread-jump
  preference.

### Where each action lives

| User intent | Proposed location | Behavior |
| --- | --- | --- |
| Switch to a favourite club | Star on home and club | Search or sort favourites within the drawer. Club and unread links retain their original destinations. |
| Find a club by name | Menu → **Hledat kluby** | Open the native global search form and focus the query field. |
| Find a post in this club | Menu → **Hledat v klubu** | Open the native club search. Keep the optional author field labeled and available. |
| Adjust reading | Menu → **Čtení** | Show the current size in the menu row, such as **13 px**. Keep live size preview in its panel. |
| Read the club description | Menu → **O klubu** | Show the full description locally. Keep the original welcome preference control clearly separate from opening the description. |
| Read messages or manage the account | Menu → **Účet a zprávy** | Keep native messages, profile and account actions. When signed out, surface **Přihlásit se** and make the original form easy to reach. |
| Reach other site destinations | Menu, grouped by intent | Give destinations clear names and retain a route to infrequent native links. Inventory them before moving the header. |
| Continue to older posts | Native pager at the end of the list | Keep paging close to where a reader finishes. Consider one shortcut in the club menu if long lists make it hard to reach. |
| Select posts for moderation | Club menu, where available | Enter the existing explicit selection mode and retain native form ownership. |

### Opening, changing and closing views

One panel should be active at a time. Selecting a menu row replaces the list
with the chosen view. A subview has **Zpět** and **Zavřít**. Back or Escape
returns one level and restores focus to the row that opened the view. Close
dismisses the panel and restores focus to the toolbar trigger. A panel opened
directly from the toolbar goes straight back to its trigger on Escape. On
touch, show explicit controls so these paths are available without a keyboard.

Keep the same native search form nodes so typed queries survive a visit to
another view. Focus the query when search opens, and keep the fields and close
control reachable while the Android keyboard is open. Let a long view scroll
inside the panel. Avoid moving the page underneath when merely opening or
closing the menu. Opening the composer still deliberately moves focus to the
editor.

Stickiness is a secondary choice. The club toolbar helps when reading a long
thread. The homepage could scroll away with the list, keeping more viewport
for the directory after someone starts browsing. Compare those behaviors on
the phone before introducing a preference.

### Alternative: Search upfront

Add a search icon to the toolbar. It opens **Hledat kluby** on the homepage
and **Hledat v klubu** inside a club. Inside a club, global search remains in
the menu. This saves a tap when searching is frequent. The costs are another
target beside the compose pencil and less space for club names, plus an icon
whose meaning changes by page. Start with **One menu** and revisit the search
shortcut after using it on the phone.

## Code findings to carry into the work

1. **Escape can close two layers.** The global handler closes toolbar overflow
   and focuses its summary. The reading settings handler can then process the
   same key, close settings, and try to focus the reading button inside the
   now-hidden overflow. Make one handler responsible for the active panel and
   restore focus after the resulting view is visible. This belongs in the menu
   rework. [Settings handler](content.js#L175) · [Global handler](content.js#L706)
2. **Post enhancements can miss controls added later.** Once a post has a
   Kiwoun header, later enhancement passes skip it entirely. If native actions
   or the parent link arrive afterward, the post can miss its action menu or
   reply preview. Check for the header, menu, and preview separately so later
   passes can fill in missing pieces without duplicates. Keep native
   `.actions` a direct child of the post, and leave an active inline reply
   editor visible when its menu closes. [Post enhancement](content.js#L582)
3. **Prism token styles use element selectors.** The selectors
   `:is(comment, ...)` and `:is(keyword, ...)` look for tag names. Prism uses
   classes such as `.comment` and `.keyword`. Add the class selectors so the
   intended token colors apply. This can be a small independent patch.
   [Prism styles](styles.css#L175)
4. **Packaging assumes the platform default encoding.** On Windows with
   Python's legacy code page, the manifest read failed on its Czech text.
   Running with Python UTF-8 mode worked. Read the manifest explicitly as
   UTF-8. Separately, the launcher defaults to `python3`, which was unavailable
   on that Windows setup. The test launcher already accepts
   `KIWOUN_TEST_PYTHON`; any cross-platform command changes can be handled as
   tooling work. [Packager](scripts/package.py#L10) · [Test launcher](scripts/test.mjs)

The late-actions and Escape findings come from source inspection. The Prism
selectors are visible in the stylesheet. A related docs cleanup would describe
reply previews as text excerpts up to 700 characters from a loaded parent, with
the original post link available. [Reply preview](content.js#L575)

## Proposed order of work

1. Build the compact homepage toolbar and reuse the club's existing actions.
   Start with the homepage and normal club routes, then carry the pattern to
   other classic pages where the native controls fit. Preserve a usable native
   layout if an expected header or form is absent.
2. Flatten the menu and move settings, search and account controls into its
   views. Fix Escape and focus restoration here. Keep native links, form
   owners and handlers. Preserve direct links, unread shortcuts, welcome
   messages and native action responses such as `/postArticle.do` in place.
3. Ship the late post enhancement fix independently so any regression in
   reply behavior is easy to trace. Handle the Prism and Windows tooling fixes
   as small separate changes.

When implemented, compare the same route and sign-in state at 13 px in desktop
Chrome's 374 px preview and on the Pixel 10a in Kiwi. Check 320 px, 18 px and
larger reading sizes, long club names, signed-out login, the Android keyboard,
native search form ownership, menu Back/Escape focus, and an unsent main or
inline reply draft. Include the bundled Android wrapper in the eventual check
because it shares the same reader assets. Record fixture, desktop preview, and
installed-device evidence separately. See [docs/operations.md](docs/operations.md).

## ChatGPT cross-review — 2026-12-01

This is a second perspective on the proposal above, not a replacement for it.
The document is a shared brainstorming surface for the owner, ChatGPT, Codex
CLI and the Codex app. Keep proposed decisions separate from implemented and
device-verified behavior.

### Prefer the unified toolbar

Agree with **One menu** as the starting point. The homepage and club should
feel like the same application, with route-specific actions rather than two
unrelated headers:

```text
Home   Okoun                            [★] [⋯]
Club   Club title                   [★] [✎] [⋯]
```

The star is more accurate than a back chevron: this is a destination switcher,
not browser-history navigation. Keep genuine Back behavior separate. Defer
the dedicated search button until daily use demonstrates a need.

Suggested club menu order for discussion: Úvod Okounu, Hledat kluby,
Hledat v klubu, Čtení (with current size), O klubu, Účet a zprávy, other
native navigation and contextual moderation where available. Hide actions
that genuinely do not apply to the route, without losing access to native
functionality.

### Separate reading and interface scale

A reading size of 13 px must not shrink toolbar icons, touch targets, menu
labels, or account controls to 13 px. Establish independent reader and UI
typography variables. Keep the closed toolbar around 48 CSS px and main
touch targets around 44 CSS px under normal scaling; allow growth with
accessibility/font scaling. Do not impose a fixed height that clips labels
or controls. Check long Czech club names, 320 px portrait, large reading text,
and zoom independently. Avoid introducing another user-facing preference
unless the default behavior proves insufficient.

### Treat the menu as a temporary navigation surface

Prefer a small explicit state machine over nested independent disclosures:
closed, favourites, menu root, or a single selected menu subview. Give one
coordinator responsibility for transitions, Escape, focus and dismissals.
Opening a subview replaces the menu contents rather than stacking panels.
Back from a subview returns to the menu root and restores focus to its row;
Close dismisses to the toolbar trigger. Switching between the star and menu
should never leave two panels open.

Retain original native form nodes and handlers, including hidden fields and
form ownership. Preserve entered search queries when changing views. Do not
move or destroy active composer nodes. Where appropriate, use an accessible
non-modal disclosure with explicit controls; if the surface is made modal,
provide real modal focus and dismissal semantics. Keep the post list and
scroll anchor stable beneath the panel, including while the keyboard opens.
Avoid building an entire client-side router for this small feature.

A future optional dot on the favourites star could indicate known unread
activity. Only use already available, trustworthy activity metadata; no new
network requests merely to paint the dot. Missing or stale information is
not proof of zero unread posts.

### Android Back and the Gecko wrapper

The Android preview now makes native Back integration worth considering,
without moving reader UI ownership into Java. Proposed priority when the
keyboard/system has not already consumed Back:

1. If a Kiwoun menu subview is open, return to its root.
2. If a drawer or menu is open, dismiss it and restore focus.
3. Otherwise, use Gecko browser history.
4. At the beginning of history, background the app as today.

This is proposed behavior, not a claim that the current wrapper implements
it. Reuse the same web-side dismissal transition for Escape and Android Back.
If host integration needs messaging, make it a narrowly scoped contract for
the trusted built-in extension on classic Okoun origins only (e.g. handled
or not handled). Do not expose a general-purpose JavaScript bridge. Resolve
one Back event once, guard against stale/asynchronous responses across
navigation, and retain normal history behavior when no panel is active.
Do not dismiss, discard or submit a draft implicitly. Test keyboard-first
behavior, post-submit responses, long history, process death and ordinary
browser Back independently.

### Keep growth under control — after the redesign

BokounApp previously needed to split its oversized integration point.
Kiwoun should learn from that without prematurely building a framework.
After the menu behavior is stable, assess whether the shared scripts would
benefit from a small responsibility-based split:

| Candidate module | Responsibility |
| --- | --- |
| okounguts.js | Read-only native DOM dictionary; unchanged boundary |
| content.js | Initialization and incremental enhancement coordination |
| navigation.js | Shared toolbar, menu state and favourites |
| reader.js | Post enhancements, references and reading-position behavior |
| settings.js | Preferences, storage and settings UI |
| styles.css | Shared visual system |

These names are illustrative, not required files. Split only where it
reduces coupling or makes regression tests easier. Keep script load order
explicit, bundle locally, and verify both browser ZIP and Android-generated
extension assets. No separate Android implementation of the same menu.
Avoid mixing a broad refactor with the menu rewrite or independent bug fixes.

### Review and collaboration checkpoints

- Keep the original proposal's small independent late-post, Prism and UTF-8
  fixes separate from the toolbar/menu redesign; reproduce source-review
  findings with focused regression tests before declaring them resolved.
- Establish menu state/focus tests (including one Escape per transition),
  late-arriving native actions/parent links, retained search/draft nodes,
  and unchanged native navigation before packaging a candidate.
- Compare matching routes, sign-in state, CSS viewport and reading/UI scales
  across desktop Chromium, Kiwi on Pixel and the standalone Gecko app.
  Document actual results separately from synthetic fixtures.
- Preserve no-polling, native account ownership, read-only Okounguts and
  deliberate real-write authorization. See [ideas.md](ideas.md) for the
  broader Android distribution and keepalive experiments; do not fold them
  into this UI pass.
- Use Git as the shared handoff: refresh the branch before editing, record
  decisions and open questions in this document, keep changes focused and
  record test/device evidence with the relevant commit. Avoid concurrent
  edits to the same files and do not silently overwrite another agent's work.
  The owner decides which ideas graduate into implementation.

This review supports the existing direction: a better Okoun, not a
reimplementation of Okoun. No runtime changes or independently reproduced
device failures are claimed by this review.

## Future GUI idea — spatial navigation (2026-12-01)

Owner's idea: animate navigation from the favourites list into a club and
back, and from a club into an isolated reply thread and back. The purpose is
to preserve the reader's mental picture of where they came from, not merely
to decorate page changes. This is a future experiment after the header/menu
work, not a requirement for the next release.

### Three spatial layers

```text
Oblíbené            →  Club timeline        →  Vlákno
Favourite list         Selected club           Root and related replies
                       ← Back                  ← Back
```

Entering a club brings a new opaque pane in from the right. Entering a thread
does the same at the next level. Back reverses the movement, revealing the
previous surface at its original position. The underlying surface could
move slightly (e.g. 20–25% of its width) to convey depth while remaining
recognizable. Avoid crossfading the whole page or resetting the toolbar
unnecessarily. Start with roughly 220–280 ms and a gentle ease-out, then tune
on the phone. Respect reduced-motion preferences; instant navigation must
remain fully functional.

The ChatGPT discussion included a three-pane interactive mockup with synthetic
posts: tap Fotografie in Oblíbené, then Zobrazit vlákno in the club, then Back
twice. The concept is useful as a behavioral reference, not production code.

### State continuity is the real feature

- Return from a club to the same favourite row, list scroll position, filter
  and sort state, where applicable. Do not fetch the favourites list again
  just to replay the transition.
- Return from a thread to the exact originating post and viewport offset,
  preserving expanded previews and any existing unsent draft where feasible.
- Keep stable post/club identifiers and an offset as restoration anchors.
  A screenshot or a pixel offset alone is not sufficient when content moves.
- Direct links, unread jumps, search results, ordinary pagination, reloads
  and external links must retain their existing semantics. Do not animate an
  unrelated route as though it had a known parent.
- Distinguish the favourites drawer (a temporary panel for quick switching)
  from a genuine list-to-club navigation layer. Explore both entry paths;
  closing a drawer is not the same operation as navigating Back. Preserve
  actual browser history, and never invent a favourites history entry for
  a club opened directly.

### Isolated thread view

Keep two distinct operations:

| Action | Behavior |
| --- | --- |
| Tap the existing parent reference | Expand the loaded parent excerpt inline, as today. |
| Zobrazit vlákno (Show thread) | Open a full-width, isolated conversation pane, sliding in from the right. |
| Back from thread | Return to the same originating post in the club. |
| Back from club entered via favourites | Return to the same favourites context. |

The thread should contain its root and related replies, including branches
where available, not unrelated conversations from the club. Preserve original
post content, IDs, links and native actions where safely supported. Start by
investigating classic Okoun's native thread routes and reply relationship
semantics through Okounguts and the approved inspection workflow. Prefer a
native thread page with Kiwoun styling over recreating a conversation engine.

If native thread support is incomplete, label partial/local results honestly
and retain a native navigation fallback. Do not claim that all replies are
present merely because the currently loaded club window has been filtered.
No speculative recursive requests, background crawling, automatic read-state
changes or cloning live reply forms. Explicit thread entry may justify a
bounded request only after verifying native read/visit effects and ownership.
Decide thread order, focus on the selected reply, and root/branch presentation
after inspecting actual native behavior.

### Implementation avenues — investigate before choosing

1. Prefer ordinary same-origin document navigation enhanced with the
   cross-document View Transition API (CSS `@view-transition`, where supported).
   Both eligible documents must opt in. Investigate direction detection,
   transition timing, scroll restoration and interaction with the existing
   document-start assets. Browser-generated transition snapshots are visual
   aids, not retained live pages.
2. If the available engines cannot do this reliably, keep native navigation
   without animation. An explicitly scoped same-document thread pane might
   later be appropriate if native thread data and form ownership make it safe.
   Do not convert the whole site to a SPA, introduce a second hidden browser,
   or fetch and replace arbitrary documents merely to obtain an animation.
3. Compare with BokounApp's reader-pane experience (0.7.7–0.7.9, see
   [BokounApp README](https://github.com/hanenashi/bokounapp/blob/main/README.md)):
   prepare the destination before moving surfaces, keep geometry stable,
   cancel stale transitions, and preserve the origin anchor. Borrow the
   behavioral lessons, not the Kotlin/WebView implementation.

Cross-document View Transition support varies by browser and engine version.
The discussion noted a prospective Firefox 162 rollout in December 2026;
this is not evidence that Kiwoun's current GeckoView or Kiwi build supports
it. Verify the pinned Gecko runtime and actual Chromium/Kiwi targets before
selecting a technique. Do not change the engine solely for animation without
considering security updates and the rest of the app.

### Navigation and safety checks

Integrate this with the previously proposed Back hierarchy: system keyboard
first, then active menu subview/drawer, then actual thread/club navigation,
then background the app at the start of history. One Back event produces one
transition. Keep explicit accessible Back controls where useful; defer
interactive swipe-back gestures until basic navigation is stable.

Test rapid taps, Back during a transition or slow load, request failures,
long titles, unread/direct links, browser history restoration, keyboard and
draft preservation, process recreation, reduced motion, and native
`/postArticle.do` responses. Never replay a POST to animate or restore a page.
Allow the browser to navigate normally whenever transition setup fails.
Do not leave invisible interactive surfaces or trap focus in old content.

Success means that favourites → club → thread → club → favourites feels like
moving through a coherent space, with correct content and positions even
when animations are disabled. No implementation or fresh compatibility
test is claimed by this brainstorming entry.

## Looking beyond the loaded thread

[Fotki's page selection](https://github.com/hanenashi/fotki/blob/main/src/app.js#L434)
and [GoToT's date search](https://github.com/hanenashi/gotot/blob/main/gotot.user.js#L278)
are useful references for Classic Okoun's native pager. Both follow pager
links and use the date in `f=YYYYMMDD-HHMMSS` to skip through history.
Fotki caps the scan. GoToT compares each page's date range with the target,
chooses a direction, and stops when visits repeat.

For an unavailable parent, start by following its existing native link.
If inline lookup proves worthwhile, try that one link on explicit request and
confirm the exact article ID. For a future **Přejít na datum** action, follow
native same-board links with a small request cap, cancellation and loop
detection. Treat the site's cursors as opaque links and verify date and unread
behavior before searching across multiple pages.

## Source review and next slice — 2026-12-02

This follows the responsive reader and loaded-thread work through `3d155aa`.
The palette pass gives unread posts a lighter surface across all appearances
and adds a Classic Okoun palette to the same reader.

| Finding | Follow-up |
| --- | --- |
| `content.js` is about 1,384 lines. Preferences, toolbar views, favourites requests, reply lookup and post enhancement all share the entry script. | Once navigation behavior has regression coverage, extract favourites or reply/thread behavior as a small bundled module. Keep Okounguts read-only and leave initialization in the entry script. |
| Thread entry records raw `scrollY` and exit restores that pixel position. An image or expanded post can shift the timeline. | Save the originating post ID and its viewport offset. Restore that anchor and focus on exit, falling back to the saved scroll position if the post disappears. |
| The thread's **Zpět do klubu** button and Escape already call `closeThread()`. | Keep one exit operation. Verify browser Back in Kiwi as part of navigation testing, then connect Android Back to that same operation when work returns to the wrapper. |
| The desktop dock remembers its open flag, but each new document opens it with fresh list and unread requests. | Measure the cost before caching. Evaluate tab-scoped reuse of the list and keep unread freshness explicit. Invalidate on account changes and favourite mutations. |
| If the unread-list request fails, a club with no shortcut in the full list falls through to zero even though its count is unknown. | Preserve unknown separately from confirmed zero. Keep any native shortcut available and ensure sorting and labels distinguish known unread, confirmed read, and unknown. |

### Stabilize favourites → club → thread

1. **Favourites.** Restore the filter, sort, and selected row when returning to
   the favourites context that opened the club. Preserve the difference between
   dismissing the toolbar drawer and returning through real browser history.
   Cover a failed unread refresh before adding list reuse.
2. **Club → loaded thread → club.** Land back on the same post at the same
   viewport offset, with focus and the existing draft intact. Cover layout
   shifts while the thread is open and repeated entry and exit.
3. **Back in Kiwi.** Verify the visible Back control, Escape where available,
   and browser Back on mobile. Direct post links and ordinary club navigation
   must retain native history. Defer swipe, animation, and the wrapper bridge
   until the return paths are reliable.

Start with a single round-trip regression for these surfaces, then implement
the thread anchor as the first behavior change. It fixes a visible reading
problem without changing server requests or browser history.

The [development roadmap](docs/roadmap.md) carries these findings into the
implementation and Kiwi verification order.

## Owner observation batch 01 — 2026-12-06

Target the current `experiment/sliding-ui` preview first (owner reported
Preview 23 generally working). Keep the stable main implementation intact
until changes are independently reviewed and the owner approves promotion.
The following are owner observations and proposed acceptance criteria, not
claims that the faults have been reproduced or the features implemented.

### 01 — Vzkazník: first-class private messaging

Make Okoun's native Vzkazník easy to reach from Kiwoun. Prefer a dedicated
message/envelope control in the sliding UI with an unread indication only
when trustworthy native metadata is available. Keep a native menu/link
fallback and avoid overcrowding the portrait toolbar. Investigate the
best pane position and Back behavior before adding another permanent slot.

Existing groundwork: `toolbar.js` currently groups native message links
under account controls; `okounguts.js` and
[DOM notes](docs/okounguts.md) already recognize `/messages`,
`body.msgbox.room`, message IDs and incoming/outgoing classes, the native
private composer, search and mark forms. Message nodes are distinct from
board posts. Reuse the native links, actual form nodes and server semantics,
not a new messaging backend.

- Present incoming and outgoing messages legibly on narrow screens, with
  sender/recipient, subject, original time and native actions.
- Make composing and replying discoverable; preserve recipient, subject,
  text, form ownership, validation messages, search, selection and paging.
  Do not assume a threaded conversation model if Okoun does not provide it.
- Preserve message POST responses and drafts; never auto-submit, retry a
  write or replay a POST during pane navigation.
- Preserve native unread behavior; distinguish unknown from confirmed zero.
  Use existing metadata/explicit visits initially, with no background
  polling, speculative reads, or added network traffic just for a badge.
- Signed-out and expired-session states must lead to native login without
  losing drafts or exposing previous-account content. Do not persist
  private message bodies or introduce cross-account caching.

### 02 — Sliding pane flashes stale content, white, then fresh posts

Owner reports intermittent flashes while entering/loading a sliding pane:
the last known state briefly appears, a white canvas follows, then new
posts arrive. Investigate before choosing an animation. This is not yet
a confirmed root cause.

The sliding branch uses managed native frames; inspect
`sliding-navigation.js`, `sliding-navigation.css`, `content.js` and the
existing prepared-frame regression checks. Trace frame replacement,
preparation/reveal, `paneReady`, initial theme, actual first paint,
refresh, and request/slot identity. Distinguish a stale same-club snapshot,
wrong-destination content, and an unstyled or blank iframe. Reproduce with
controlled slow responses and the actual installed Kiwi preview where
possible. Do not simply mask a readiness race with a timeout.

Desired behavior:
- Keep a correctly themed opaque pane throughout the transition, including
  before a child frame paints. If safe, retain the previous view or a
  noninteractive same-account/same-destination visual snapshot until the
  prepared destination is ready. Otherwise show a themed placeholder.
- For slower loads (roughly 150–250 ms as a starting point, tune on phone),
  optionally dim/softly blur the retained view and show a small loader or
  progress cue. Use a short fade/unblur when the current request is ready.
  Fast loads must not be artificially delayed. Keep reduced-motion support.
- Commit the prepared destination once, not through a visible blank or
  stale intermediate page. Reject late readiness from obsolete requests;
  clean up loading state on failure/cancel and keep a native fallback.
  Stale/hidden views must not remain interactive or expose another account.
- Keep scroll anchors, swipe feel, Back, native unread state, direct links
  and drafts intact. No new polling, prefetch reads, duplicate native GETs
  or POST replay merely for animation.

Test light/dark/classic themes, fast and slow loads, revisit/refresh,
rapid successive destination changes, swipe cancellation, Back while
loading, failures/timeouts and reduced motion. Add a focused fixture
regression covering the visible reveal state and request counts. Report
what was actually seen on a physical device versus automated tests.

### 03 — Two authenticated accounts for Vzkazník validation

The owner states that two authenticated accounts are available for
Kiwoun development and can send messages to each other. Use only those
owner-designated accounts through their existing separately authenticated
profiles. The primary agent alone coordinates live work via the approved
gateway/device workflow in AGENTS.md and docs/operations.md. Establish
both actual identities and intended recipient locally before any send;
do not guess account names, expose credentials, or create another browser
against the owned profiles. If the accounts/profiles cannot be reliably
identified or accessed, stop the live portion and report the blocker.

For this batch, the owner authorizes narrowly scoped test-message exchanges
between those two accounts only. Use harmless synthetic content with a
unique KIWOUN-QA run marker, e.g. an A→B test message and a B→A reply.
Verify expected recipient before each deliberate submission, inspect the
result and do not retry blindly. No third-party recipients, public posts,
unrelated account changes or deletion of existing messages. Deletion or
destructive cleanup requires separate authorization, even for test data.
Leave existing private correspondence and drafts untouched; avoid reading
unrelated messages beyond incidental page rendering and do not export them.

Exercise the native send/result flow, receipt, unread indication and native
read-state transition, reply recipient/subject, ordering, return navigation
and test-message search. Validate account isolation in separate profiles
and synthetic sign-in/expiry fixtures rather than forcing real logout.
Use synthetic fixtures for destructive actions and failure cases. Keep
all private content, credentials, raw HTML and screenshots out of Git
and subagent handoffs; report sanitized evidence only. Subagents may work
on isolated fixtures and code, not operate either live account.

### Suggested work order and handoff

**Preview 24 handoff (2026-12-06).** The loading fix and Vzkazník are on
`experiment/sliding-ui` in separate commits. The owner has started Kiwi
testing with the checksum-verified ZIP in Pixel Downloads. Physical-device
observations and the two-account Vzkazník exchange are pending. Record the
owner's next observations before choosing another slice.
[Validation log](docs/validation.md)

Start with 02 as a focused regression fix on the sliding preview; then
implement 01 in a separate commit with 03 as its validation plan. Inspect
current branch/worktree and existing changes first. The order is proposed
for keeping loading fixes separate from the messaging feature, not a
requirement to refactor the entire navigation stack. Keep existing
orchestration economical and follow the project-local agent rules.
Run relevant tests and packaging, document results and remaining real-device
checks, and report the candidate for owner testing. Do not merge into main
or publish a release merely because the implementation is ready.

## Owner observation batch 02 — 2026-12-06

Follow-up to Preview 23 (0.3.22-sliding.23) and Preview 24
(0.3.23-sliding.24). Work on `experiment/sliding-ui` first. These are
owner observations and proposed refinements, not claims of completed fixes.

### 01 — Session expiry: dead login link (high priority)

On Preview 23, after session expiry, Kluby shows an empty favourites list
with the **Přihlásit se na Okounu** link. Tapping it does not open the
login form. The owner highlighted the address bar: the route is
`/fav/topics` with the visible start of a `#kiwoun-lo…` fragment.
Source inspection on Preview 24 establishes that the complete login
fragment used by Kiwoun is `#kiwoun-login`. The screenshot alone does
not establish the complete URL or whether the document reloaded.

Relevant source leads (Preview 24):
- `favorites.js`: `LOGIN_HASH` and `LoginRequired` add
  `#kiwoun-login` to the target URL. The ordinary favourites drawer's
  `openLogin(href)` already handles the same-path/same-query case by
  changing the destination path before calling `location.assign`.
- `sliding-navigation.js`: `kind(url)` excludes that hash from the
  sliding route classification, but `render()` emits an ordinary anchor
  for `loadError.href` (Přihlásit se na Okounu).
- `toolbar.js`: `showLogin()` opens the account subview if the native
  login form is actually present.

Likely failure: fragment-only navigation on an existing favourites
document does not trigger document initialization or fetch a fresh
signed-out response. The sliding track therefore stays visible. This
is a source-supported hypothesis, not a runtime-confirmed root cause.
Reproduce on the current preview before fixing. Reuse or extract the
existing login-navigation safeguard where appropriate; check the
already-at-hash case and whether a native login form is already present.
Make a deliberate fresh GET to a verified native login-capable
destination when necessary, not just a hash update. Avoid loops,
unnecessary requests, forced logout, or a reload of a POST response.
Preserve normal modifier/new-tab link behavior and drafts.

Acceptance: from both a stale signed-in favourites document and a
signed-out entry, tapping the link reveals usable native login; after
explicit successful login Kluby becomes usable and favourites refresh.
Cover same-path/hash-only and different-path destinations, repeated
taps, failed login and Back, signed-in detection, unsent drafts, and
the analogous Vzkazník expiry flow. Do not surface previous-account
cached content. Use synthetic expiry fixtures before any authorized
physical-device verification. Keep credentials and form values out of
diagnostics.

### 02 — Vzkazník: match the Kiwoun reading style

Owner is testing Preview 24 on Kiwi. The envelope control and unread
dot in Kluby look good. The initial Vzkazník functionality is promising,
but the real mobile layout still inherits substantial legacy styling.
Screenshots show the following on both /messages and /postMessage.do:
- Very narrow metadata column splits usernames, dates and times across
  multiple lines, producing excessively tall cards and large empty areas.
- Subject and message body are indented by the old avatar/metadata gutter.
- Native search fields, large orange **Nový vzkaz** disclosure, pager and
  standalone **Smazat** occupy much of the viewport before the first message.
- Delete checkboxes are always visible, and legacy reply/action decoration
  remains. Preserve native actions but reduce visual noise.

Proposed direction: reuse the compact club-post design rather than chat
bubbles or a separate messenger aesthetic. Keep the current envelope
entry, unread dot, Vzkazník title, Kluby return, pencil and overflow.

- Use a compact horizontal message header: roughly the same avatar size
  as club posts, clear incoming/outgoing arrow with accessible Od/Pro
  semantics, sender/recipient name, compact timestamp and action menu.
  Allow long names to truncate or wrap sensibly; keep full values reachable.
  Reuse relative/exact date behavior when the native date is parseable,
  retaining the original date and safe fallback. Avoid character-by-
  character wrapping. Do not infer unread from message direction.
- Give subject and body the full reading width. Use the current theme
  variables, modest separators and native unread distinctions, including
  Classic, light and dark palettes. Keep native links and content intact.
- Move native search into an accessible toolbar menu/view, preserving
  both term and correspondent fields, values, form owner and submission.
  Remove the redundant orange composer disclosure from ordinary reading
  only once the pencil reliably opens/closes the existing native form;
  keep an accessible fallback and native validation/status messages.
- Prefer the club pager's compact presentation, retaining all native
  destinations and search context. Remove excess top whitespace.
- Prefer explicit selection/management mode for checkboxes and Smazat.
  Preserve native mark-form ownership and selected values, make the
  delete action intentional, and never trigger it automatically. Keep
  Reply and other existing actions discoverable, e.g. via per-message
  overflow. Use original native nodes/handlers rather than rebuilding
  the form or cloning live controls.

Inspect the actual native DOM/legacy CSS via approved structural
inspection. Update the synthetic messages fixture to represent the
real legacy metadata, composer, search, pagination and action structure
that caused the mobile failure. Test actual visual geometry (not just
element presence), at 320/374/390 CSS px and desktop: short and long
names, long dates, subject/body width, incoming/outgoing and native
unread states, reply/compose open and closed, search/paging, selected
management state, all palettes, and native POST response without
redirect/replay. Verify no clipped controls, overflow or large legacy
gutters. Confirm on installed Kiwi, then check shared Gecko assets if
applicable.

The owner's screenshots show message rows, the unread indicator and a
native message POST response during manual testing. Do not treat these
as proof of all delivery, unread, expiry or two-account flows. The
Preview 24 validation log reports the gateway's classic-profile/write
limitations; keep that live QA blocker explicit until resolved.
Use synthetic data in fixtures, tests and screenshots committed to Git;
do not copy the owner's private correspondence, usernames, avatars or
message text into project documentation or agent handoffs.

### Preview 25 handoff

The expiry and Vzkazník changes are in separate commits on
`experiment/sliding-ui`. Physical Kiwi checks and the two-account exchange
are the next verification steps. [Validation log](docs/validation.md)

### Handoff

Fix the login recovery first, then the visual Vzkazník pass in separate
commits. Preserve Preview 24's loading fix, navigation and drafts. Follow
AGENTS.md and docs/orchestration.md. Run relevant regression tests and
packaging; report real-device results separately from fixtures. Keep
the sliding work on its experiment branch and do not promote or publish
without authorization.

## Owner observation batch 03 — 2026-12-07

Target `experiment/sliding-ui`, currently Sliding Preview 25
(0.3.24-sliding.25). The owner reported that initial testing looked good,
including the improved Vzkazník layout. Subsequent observations below
are from actual Kiwi use. They are not independently reproduced fixes.
The Preview 25 validation log records 66 automated checks passing;
live two-account verification and comprehensive physical checks remain
separate from that result.

### 01 — Vzkazník: conversation presentation and correspondent filter

Explore a chat-like layout while preserving the existing chronological
Vzkazník and native correspondence model. The owner specifically wants
their own avatar on the **left** for outgoing messages, and the other
person's avatar on the **right** for incoming messages. Do not reverse
these positions to imitate conventional chat apps.

- Use the signed-in account's actual avatar for outgoing messages, not
  the recipient's avatar mislabeled as the sender. Obtain identity/avatar
  only from trustworthy native account metadata; use a neutral fallback
  if unavailable. Keep correspondent identity discoverable in both
  directions, especially in the unfiltered list.
- Use subtly differentiated theme-aware surfaces and alignment, without
  sacrificing reading width, native subjects, timestamps, unread meaning,
  links, or message actions. Retain the compact Preview 25 layout as a
  fallback or alternative if necessary. Long content must wrap normally.
- Provide a simple correspondent-only filter. Tapping the correspondent's
  name/avatar can enter that conversation; retain an obvious selected
  correspondent and clear-filter control. Outgoing self-avatar must not
  mistakenly filter to the current account.
- Reuse the native **Komunikace s kým…** search field and verified native
  GET semantics to find communication across the full available history,
  not just the loaded page. Preserve any deliberate text-search query
  and pagination appropriately; verify that native search includes both
  directions before promising that behavior. Keep newest-first order
  initially, and do not claim a complete conversation when paginated.
- In a filtered conversation, consider prefilling the native compose
  recipient with that correspondent, without overwriting an existing
  draft or submitting anything automatically.
- No real-time messaging backend, polling, private-message index or
  cross-account message cache. Preserve the current message management,
  reply, expiry and return-navigation contracts.

Check incoming/outgoing pairs, multiple correspondents, filtered paging,
clearing the filter, composing/replying, unread state, drafts, account
switching and all palettes. Use synthetic fixtures; follow existing
two-account QA authorization and gateway restrictions for any live
test exchanges. Keep private correspondence out of Git and handoffs.

### 02 — Club: temporary broken native layout after posting (high)

On Preview 25, immediately after posting inside the sliding club pane,
the owner saw the unenhanced legacy layout briefly: orange native
Přispět disclosure, oversized avatars, usernames wrapping one character
per line, and absent compact toolbar. It subsequently returned to
normal. The outer URL remained /fav/topics in the observed screenshots.

Investigate the native POST response lifecycle in the existing managed
frame, not just initial GET/iframe creation. A frame may navigate while
retaining its slot and WindowProxy, so check document identity and
readiness for each navigation. Trace form submission, frame preparation,
native CSS paint and Kiwoun initialization. The suspected readiness
race is not yet a confirmed root cause.

Apply the previous themed prepared-pane/reveal principles where
appropriate, without a flash of legacy layout or blank white canvas.
Keep the response URL, native status/validation messages, form handlers,
draft behavior and scroll/unread semantics intact. Do not redirect,
reload, duplicate, retry or replay the POST. Failure must leave a
usable native fallback rather than indefinitely hiding the response.
Avoid artificial delays and honor reduced motion.

Add a slow-response/slow-initialization fixture that observes the actual
visible layout during and after a single native-style POST, not merely
the final DOM. Test successful and rejected submissions, Back and
subsequent posts, request counts and actual Kiwi where authorized.

### 03 — Club moderation: overlapping checkbox and post menu

When club selection/moderation mode is active, the native checkboxes
occupy the same hit area as the post's three-dot menu. Owner proposes
replacing the per-post overflow with the checkbox while selection is
active, restoring the menu when leaving the mode. Close any open
conflicting menu on entry. Keep one deliberate control per hit area,
adequate touch targets, accessibility/focus and original checkbox form
ownership. Do not disturb the current checked values or silently select
a post. Preserve ordinary reply/bookmark actions when leaving management.

Test narrow mobile widths, long names, multiple selections, mode toggles,
keyboard access and the post menu after exiting the mode.

### 04 — Club moderation: Smazat not working (high)

Owner selected a post in the test club and reports that Smazat did not
work. Investigate independently of the checkbox overlap: hit testing,
native mark form ownership, checkbox names/values, submit control,
handlers, form action and response behavior. Do not assume this is just
CSS or that a server-side deletion occurred.

Use synthetic fixtures to assert that only the explicitly selected
synthetic IDs reach the correct native form through a deliberate user
action, and that the result remains visible and is never replayed.
Check that an empty selection does not accidentally send a destructive
request. Preserve native confirmation and permission boundaries.
Do not perform real deletions, even in the test club, without separate
explicit authorization. Keep this issue open until actual functional
evidence supports closing it; styling alone is insufficient.

### 05 — Vzkazník: remaining whitespace above messages

Preview 25's compact message presentation is a substantial improvement.
The owner screenshot nevertheless shows a large empty vertical area
between the pager and the first message. Inspect legacy form wrappers,
margins, clear elements and hidden composer/search/management regions.
Remove only the unused space, not legitimate status, validation,
pagination, open composer or management controls. Measure the top
reading area with those views both open and closed on narrow screens.
This can be included in the conversation-layout refinement.

### 06 — Kluby: inverted active tab

Replace the awkward rounded underline on the horizontal tab strip
(Oblíbené / Aktuální / Nové / Nedávné / Témata) with a compact filled,
softly rounded active button using theme variables and contrasting
foreground text. Retain clear selected-state semantics and sufficient
contrast in Classic, light and dark appearances. Keep the inactive tabs
quiet and the header compact.

Prefer hiding the distracting visible horizontal scrollbar if scrolling
remains discoverable and usable; retain horizontal swiping, keyboard
access, focus visibility, and auto-scroll the selected tab into view
without resetting the list position. Keep the envelope/unread control
stationary at the right, outside the scrolling strip. Test all tabs,
small viewports, touch interaction and existing pane-swipe arbitration.
Do not turn a tab swipe into accidental club navigation.

### 07 — Témata: instant all-club search and persistent local directory

The owner finds category-by-category filtering too restrictive: to
locate an arbitrary club, one must first know and enter its category.
Add a searchable all-club directory alongside the existing category
browser, so a few keystrokes can locate a club across topics.

Current Preview 25 source: `sliding-navigation.js` reads the native
home directory, keeps visited category lists in an in-memory
`topicLists` Map, and performs Czech case/accent-insensitive name
matching. That cache does not survive document closure. Earlier
physical testing observed 58 categories, not a current measured
complete club count. Existing native board search is a useful fallback.

#### Discovery before indexing

Investigate whether native Okoun exposes a complete directory or a
more efficient supported listing/search route. Verify coverage,
pagination, canonical club IDs, redirects, category membership,
authentication and normal visit/read side effects. Prefer a native
complete listing if it exists. Do not guess undocumented endpoints,
brute-force board IDs, scrape post bodies or assume that the category
index contains every club. Native server search should remain usable
when local results are missing, stale or incomplete.

If category traversal is the only reasonable source, build an index
only through an explicit owner/user-triggered operation after confirming
the request cost. Use conservative sequential or tightly bounded
requests, cancellation, progress, backoff on errors and stop on auth
failure or rate limiting. Resume safely rather than starting from zero.
Never fetch every category at application startup, on each tab visit,
or on every keystroke. No continuous/background polling. Do not
introduce a separate hosted service or central crawler for this feature.

#### Proposed UI and cache

- Under Témata retain **Kategorie** and offer **Všechny kluby**, with
  a single obvious filter field. Preserve category browsing, filters,
  scroll positions and native navigation. The all-clubs mode may show
  category labels and matched counts, with native search fallback.
- Search the local index immediately using existing Czech normalization,
  including multiword partial matches where sensible. Sort predictably
  and consider ranking exact/prefix matches first. Render a bounded
  number of rows or paginate locally for large results. Typing must
  cause **zero network requests**, including when the query is empty.
- Show honest cache state: not built, indexing progress, partially
  indexed, last successful refresh, stale/offline and errors. A partial
  index must never claim that zero matches means the club does not exist.
  Provide manual build/update, cancel and clear-cache controls.
- Store only minimal directory metadata: canonical club ID/path,
  display name, category memberships and refresh/coverage metadata.
  Deduplicate by canonical ID rather than title. Store a schema version
  and enforce sensible size limits. Do not store posts, images, full
  HTML, unread counts, credentials or private messages in this index.
- Evaluate existing extension-local storage first against measured
  serialized size and latency in Kiwi and GeckoView. IndexedDB is an
  alternative if justified by volume or incremental transactions; ensure
  storage ownership, account isolation, compatibility and migration.
  Do not add permissions or a dependency simply to create a database.
  Earlier size examples (roughly 200 bytes per club) were estimates,
  not measured directory size.
- Keep directory scope tied to the verified origin/account or a
  demonstrably public directory. Never merge private/restricted club
  metadata across accounts or expose cached entries after logout or
  identity changes. Reuse the established account-scoping principles.
  Discard late updates from obsolete identities or cancelled builds.
- Update category membership when that category is naturally visited.
  Offer manual refresh and investigate a modest age-based refresh on
  explicit directory use only if measured costs justify it. Keep the
  last valid same-account index searchable while updating. Compare
  stable IDs and names; update additions/renames/memberships. Remove
  entries only when authoritative complete coverage establishes removal,
  not because of a failed or incomplete category request. Commit
  consistent snapshots or per-category transactions.
- Preserve current native favourites/unread shortcuts as live metadata
  separate from the directory. Opening a result uses the existing
  canonical club-navigation path, with no speculative reads or changes
  to unread state just for indexing.

Start with structural inspection and a request/storage budget, then
prototype persistent metadata and instant filtering on synthetic data.
Verify restart persistence, deduplication, partial/failed/cancelled
refresh, rename/move, account change, Czech search, zero-request typing,
offline behavior and compatibility with the sliding pane. Measure
large-list responsiveness on actual Kiwi. Report native directory
coverage and cost before attempting a full live index build. If a safe
complete source is unavailable, ship an honestly partial index plus
native search rather than promising exhaustive coverage.

### Handoff and proposed work order

1. Stabilize club post-submit rendering and moderation (02–04).
   Keep functional fixes independently testable and destructive live
   actions out of scope.
2. Refine the club tab strip (06).
3. Explore conversation view and correspondent filter, including the
   remaining Vzkazník whitespace (01, 05).
4. Investigate the complete directory source and persistent-index design
   (07); proceed in a separate bounded slice once the source and cost
   are established.

This order prioritizes correctness before new convenience features.
Do not interpret it as authorization to implement the entire backlog
in one expensive session. Preserve Preview 25's login recovery and
messaging improvements. Follow AGENTS.md and docs/orchestration.md:
direct economical work by default, delegate only where useful, keep
live operations with the primary. Run relevant regression tests,
package candidates and record actual validation and unresolved issues.
Stay on the sliding experiment branch; no promotion or release without
owner approval. Owner screenshots are evidence of visual observations,
not permission to copy private content or perform destructive actions.

## Owner observation batch 04 — 2026-12-07

Target `experiment/sliding-ui`, Preview 26 (0.3.25-sliding.26).
The candidate's validation log records 69 automated checks passing on
the final run; one favourites Back test initially timed out and passed
on rerun. The owner is now testing the installed Kiwi preview. Do not
treat the fixture result as proof of complete physical-device coverage,
particularly native moderation deletion or two-account message delivery.

### 01 — Vzkazník: clearing the correspondent filter breaks layout

Owner observed that the filtered conversation at
`/msgbox.do?searched` has the intended compact headers and avatar
placement. Tapping **Zrušit filtr** takes the browser to `/msgbox.do`,
where native search fields become visible, the pager overlaps them, and
the **Starší** control wraps vertically, one character at a time. The
message rows themselves still have their compact styling.

This is a real-device regression missed by the Preview 26 fixture,
which exercised the filter and clear paths. Investigate the actual
response DOM and legacy CSS of the unfiltered native action route,
including search/pager wrappers and form ownership. Partial enhancement
or a route-specific structure/layout difference is a hypothesis, not
a confirmed root cause. Compare `/messages`, `/msgbox.do`,
`/msgbox.do?searched` and `/postMessage.do`. Prefer consistent
structure-aware enhancement over a special-case redirect; preserve
native GET/search semantics and never redirect or replay a POST merely
to normalize the layout.

Acceptance:
- Apply and clear the correspondent filter repeatedly, page in either
  state and open direct message URLs. All variants retain the compact
  Vzkazník layout with readable, horizontal pager controls.
- Search remains accessible from overflow but is not unexpectedly
  visible in ordinary reading. Opening it deliberately preserves
  native fields, values, handlers and form ownership.
- Preserve the selected correspondent when paging, clear it correctly
  when requested, and keep other deliberate search criteria as intended.
  Preserve avatar direction, unread semantics, account isolation,
  compose/reply drafts and native status/validation responses.
- Extend the synthetic fixture to model the real unfiltered
  `/msgbox.do` structure, and assert geometry/non-overlap, not just
  the presence of controls. Check 320/374/390 px portrait widths,
  desktop and all palettes; verify on installed Kiwi when available.
  Do not commit the owner's private message bodies, avatars or names.

### 02 — Persistent searchable club directory: implementation slice

The owner approved moving from batch 03 discovery to implementation.
See the measured discovery report `docs/club-directory.md` on
`experiment/sliding-ui` for the 2026-12-07 read-only gateway probe:

- Home exposed 58 native topic links. Three sampled categories contained
  61, 29 and 40 canonical club paths respectively, 130 distinct paths
  total. No recognized pagination or duplicate memberships in that
  sample; the legacy topic route redirected to its canonical route.
- No supported complete directory was found in the inspected navigation.
  Native `/searchBoards.do` returned results for a targeted keyword.
- A one-page-per-category scan would cost 59 document GETs from scratch,
  or 58 when the home topic list is already loaded. Actual pagination,
  redirects and retries may increase the cost. No full scan was done,
  no club pages were opened, and the total club count, exhaustive
  coverage and cross-account equivalence remain unverified.
- The compact UTF-8 JSON sample was 7,765 bytes for 130 clubs (roughly
  60 bytes per club). At the sampled density, 10,000 clubs would occupy
  about 0.6 MB before coverage and storage overhead. This is a measured
  sample and an extrapolation, not a verified complete-directory size.

#### Suggested implementation

Prefer a focused bundled `club-directory.js` module with a small
interface to the sliding Kluby pane rather than growing
`sliding-navigation.js` further. Keep Okounguts read-only. Use existing
extension-local storage initially if measured quota/latency are suitable
in Kiwi and GeckoView; move to IndexedDB only if justified. Update
manifest load order and package/Android asset handling as required,
without adding unnecessary permissions or dependencies.

1. Implement the schema, account-scoped persistence, deduplication,
   search and refresh state against synthetic records first. Store
   canonical paths, names, topic membership and version/coverage
   metadata only. Restore the index on reopening with zero network
   requests for typing. Keep favourites/unread metadata separate.
2. Add **Kategorie / Všechny kluby** within Témata. Preserve category
   browsing and its filter/scroll state. All-clubs search uses Czech
   case/accent-insensitive matching, a bounded result list, category
   labels where useful, and an explicit native search fallback.
3. Add **Vytvořit index klubů** / **Aktualizovat index** controls.
   Reuse the already loaded topic list if valid. A wider fetch is
   explicitly initiated by the user, sequential and resumable, with
   cancellation, visible progress (e.g. categories indexed / known
   categories), partial-result search, per-category durable checkpoints,
   and a conservative request budget. Fetch only verified native
   directory pages, parse inertly, and do not visit individual clubs
   or load their assets. Stop on auth failure, rate limiting or
   unexpected structure; no blind retries or guessed endpoints.
   Do not automatically run a complete live scan during implementation
   or testing. The user can initiate the actual build in the preview.
4. Naturally visited categories can update their own records. During
   manual refresh retain usable same-account data and replace a category
   only after validating a complete successful response. Deduplicate
   across categories by canonical path, handle renames/moves, preserve
   unrelated memberships and never delete entries based on a failed or
   incomplete fetch. Keep incomplete/paginated coverage explicit.
   Defer timed or automatic refresh until practical measurements warrant
   it; no polling or startup-wide scan.
5. Scope all reads, writes and in-flight operations to the verified
   origin/account. Hide account-scoped data when identity is unknown
   or expired, reject obsolete completions and prevent cross-account
   leakage. Provide cancel and clear-index controls. Never persist
   posts, images, private messages, raw HTML or credentials.

Report coverage honestly: an indexed set of all known topics is not
proof of all clubs on Okoun. Keep a native search option if a local
query misses, and distinguish an empty cache from zero matches.
Opening a result must use the existing club-navigation path, with
normal native visit/read behavior only on deliberate entry.

Acceptance includes synthetic restart persistence, overlap/deduplication,
Czech search, partial and failed refresh, cancellation/resume, rename
and move, quota/write failure, account change and expiry, and zero
requests during local search. Measure serialized size and performance
with a realistic large synthetic index. Verify the bundled storage
and navigation behavior on Kiwi; report Gecko checks separately.
Any live discovery beyond the existing sample should be narrow and
within the approved gateway workflow. No automatic full live crawl.

### Handoff

Fix the Vzkazník regression first, then implement the directory as an
independent slice. Keep Preview 26's post-response, moderation, tab
and conversation improvements intact. Continue checking the earlier
physical-device regressions; do not claim real deletion or two-account
delivery is verified merely because the synthetic suite passes.

Use AGENTS.md and docs/orchestration.md, with direct Luna/low work by
default and narrowly scoped delegation only when useful. Keep live
operations with the primary. Run relevant regression tests, package
the next preview, transfer it to the owner's phone if the approved
device route is available, and record actual results and limitations.
Commit and push to the experimental branch; no merge into main or
release publication without owner authorization.
