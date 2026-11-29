# Validation log

## 0.2.4 candidate — local welcome and wide math, 2026-11-29

At the owner's request, live testing is deferred. No gateway or phone connection,
navigation, refresh, installation, or account action was used for this pass.
Browser plugin not available; used the existing isolated Playwright/Chromium 145
extension setup with synthetic responses at the normal test-board URL.

`npm test`: **26 pass** (seven Node checks, nineteen Chromium checks). The fixture
now reproduces a collapsed native welcome with an ellipsis wrapper, native form,
content button/link handlers, and a wide formula. Checks establish:

- Opening club tools reveals the final description paragraph without clipping,
  leaves native `.col` intact, and performs no native state action.
- Text clicks, native content buttons and normal fragment links do not bubble
  into the simulated welcome toggle. Explicitly opening the native-control fold
  and pressing its button still submits the synthetic native form.
- Wide formulas, code and tables actually scroll within their regions at
  320/390/412/1280 px, with no document overflow. The math region supports
  keyboard scrolling and formulas inserted later receive one wrapper.
- Existing post-result, draft, reply, settings and form-ownership regressions
  pass. Page and console errors are checked; none were observed.

Fixture screenshots at 390 px were visually inspected outside Git. This covers
synthetic layout and event boundaries, not the real native site's registration
order, delegated content handlers, KaTeX variants, or physical Kiwi interaction.
The welcome content boundary intentionally stops click bubbling; callbacks
delegated outside that region need live testing, while target handlers and default
anchor behavior are covered. Native forms and original content nodes are retained.

`npm run package` builds `dist/kiwoun-0.2.4.zip`. This is a test candidate; the
published 0.2.3 release and the phone's installed extension are unchanged.

## Unreleased — Okoun Night inventory, 2026-11-29

Statically reviewed the owner-provided Okoun Night 0.5.0 ZIP from Pixel Downloads.
It was not installed or executed. [Review notes](okounnight-review.md) retain
provenance and separate prior live observations from reference-only hooks.

`npm test`: **24 pass** (seven Node checks and seventeen isolated Chromium
checks). The added real-DOM regression covers local versus global search,
welcome form identity, favourites form scoping, distinct board/unread links,
highlighted/ignored states, direct subject selection, missing regions, and
unchanged markup. Field getters throw if helper code tries to read their values.
`npm run package` and `git diff --check` pass.

No fresh live markup verification or physical-phone UI test is claimed. No phone
extension, GitHub release artifact, live account state, or visual styling changed.

## 0.2.3 — native posting result, 2026-11-29

Shizuku screenshots of the owner’s current Kiwi page confirmed that native
posting had left a rendered club at `/postArticle.do`. The header and controls
fell back to the generic layout, and post metadata lost its compact headline.
The extension had previously classified boards only from `/boards/...` URLs.

Okounguts now recognizes the previously mapped native `body.board` structure
with a main composer or article nodes at other action-response URLs. This is
read-only classification. It does not rewrite the URL, redirect, click anything,
read draft values or resubmit a form. The board id remains nullable when it
cannot be derived from a canonical board URL. Native result messages remain.

`npm test`: **23 pass** (seven Node checks and sixteen loaded-extension Chromium
checks). The new browser regression follows an actual isolated fixture form
POST to `/postArticle.do`, verifies one POST, preserves its result URL and
message, and checks toolbar, 28 px avatars, hidden action menus and no overflow.
Both request and response are fulfilled from synthetic HTML; no live write occurs.

The actual phone page was not reloaded, resubmitted or navigated away from.
Final-build physical verification on that POST response remains pending because
the on-the-go Shizuku route supplies screen captures without Kiwi DOM/CDP access.
The synthetic POST-result screenshot was visually inspected. To leave a real
POST result, use its native club-title link for a normal board navigation rather
than refreshing the form response.

## 0.2.2 — actual open composer, 2026-11-29

Inspected the owner’s current Kiwi test-board tab directly. The main composer
was open and focused; it retained a native orange surface, 50 px avatar and
67 px form gutter. Its editor was only about 268 px wide inside a 374 px
viewport. The previous synthetic composer did not represent these constraints.

The CSS fix was previewed in that same live tab without reloading, changing
field values, submitting anything or replacing native controls. Measurements:

- viewport/document: 374/374 px; form/editor: approximately 351/351 px;
- composer background: transparent; duplicate composer avatar hidden;
- title and textarea share the full reading-column alignment;
- Send, Preview and the installed OPUc control fit within the viewport;
- focus and the draft textarea node were retained;
- SVG toolbar and post icons replace inconsistent font glyphs;
- native Markdown paragraph padding and outer margins were reset.

The before/after live screenshots were visually inspected for field alignment,
surface, gutters, native controls, icon consistency and post spacing. Temporary
preview styling remains in the current tab; reload requires the packaged update.
The existing draft was not read or modified.

`npm test`: **21 checks** cover the original flows plus a native-like orange
composer/avatar/gutter/YUI-wrapper fixture and Markdown padding. Composer
geometry is checked at 320/390/412 px with drafts preserved and zero submissions.
The main/reply handler, form ownership and preferences tests remain in place.
The ZIP is packaged as 0.2.2, keeping the stable 0.2.1 manifest identity.

## 0.2.1 — post-first reading layout

The accepted reference is the Bokounapp hierarchy recorded in [design.md](design.md):
one compact club toolbar; 28 px headline avatars; flat, full-width posts; quiet
metadata; native operations available through overflow controls.

`npm test`: **19 passed** (six Node dictionary tests and thirteen Python tests
with the actual extension loaded in isolated Chromium 145). Browser plugin not
available; Playwright 1.58.0 used.

| Check | Result |
| --- | --- |
| One 48 px board toolbar; first post begins below it | Pass |
| Portrait layout at 320/390/412 px and desktop at 1280 px | Pass |
| 28 px avatar; native subject and body retain full column width | Pass |
| Long club/author names and posts without avatars | Pass |
| Post menu opens, Escape/outside click closes it, native Reply handler survives | Pass |
| Inline reply stays full width; outside click retains its unsent draft | Pass |
| Native compose handler opens once; visible composer/draft preserved | Pass |
| Moderator controls reveal locally and retain native form owners | Pass |
| Native navigation, account, board search and pagers remain reachable | Pass |
| Preferences persist; reset/Escape work; late posts enhance once | Pass |
| Early styles do not wait for slow resources; media/table/code fit | Pass |
| No nested forms, no synthetic submissions, safe ZIP and manifest | Pass |

The native live test board was inspected in Kiwi 137 before the final build.
Opening Reply confirmed that Okoun adds `.replyForm` and an inline editor to
the original direct-child `.actions` region. That region now stays in place.
The headline menu controls its appearance; active reply editing remains visible
when the menu closes. A regression test reproduces that native lifecycle.

A Pixel 10a/Android 17 preview of the final source used an authored synthetic
fixture through a temporary localhost ADB reverse. This avoids overlapping
content scripts from older installed copies. Measured in Kiwi 137:

- viewport and document width: 374 px; toolbar: 48 px; avatar: 28 px; body: 18 px;
- first post: approximately 55 px from the document top;
- inline reply width: approximately 351 px, equal to the post width;
- DOM-driven Reply, outside-click draft retention, native compose handler and
  zero submissions passed. The CDP touch-event probe did not activate fixture
  handlers on this Kiwi build; physical touch validation remains pending.

Both the final Chromium screenshot and physical Kiwi fixture screenshot were
visually inspected against the accepted layout: toolbar density, avatar sizing,
headline hierarchy, full-width body, flat separators, palette and wrapping.
Above-fold labels match the accepted structure. Native post subjects, HTML,
images and links are preserved. No generated artwork is used.

The installed early 0.2.0 copy was observed on the phone. A 0.1.0 duplicate had
also been present; it was already removed by the time the automated disable
attempt ran. The final 0.2.1 ZIP has a stable public identity, and older keyless
copies must be disabled for the one-time transition. No account login, logout,
post, deletion or other account mutation was performed for this release.

Remaining: fresh installation of the final 0.2.1 ZIP in Kiwi, settings persistence
across Kiwi restarts, physical tap/keyboard checks, and a live final-build inline
reply check. Automated real-extension tests cover the corresponding synthetic
flows; the phone fixture preview is not claimed as an installed-extension test.
Screenshots remain under `/tmp`, outside Git.

## 0.1.0 — initial release, 2026-11-29

Flow under test: classic Okoun board opens → text and native navigation become
readable in portrait → secondary controls can expand → reading preferences work
without changing native account data.

## Automated checks

`npm test`: **15 passed** — six Node dictionary tests and nine Python tests using
the actual Manifest V3 extension loaded into disposable Chromium 145 profiles.
No gateway browser profile is used. Browser plugin not available; Playwright
1.58.0 is the browser test runtime.

| Check | Result |
| --- | --- |
| Intended board identity and meaningful rendered content | Pass, synthetic classic fixture |
| Uncaught errors / blank or failed extension UI | Pass |
| Document fits 320, 390, 412 and 1280 px viewports | Pass; no global overflow hiding |
| Default post text at least 18 px, wide images fit | Pass |
| Long links wrap; wide code and tables scroll locally | Pass |
| First post begins within 400 px at 390 px viewport | Pass |
| Favourites, unread favourites, composer and paging remain visible | Pass |
| Secondary controls remain reachable through disclosures | Pass |
| Native form targets, draft text and reply URLs preserved | Pass |
| Moderator checkboxes/buttons retain their original form owner | Pass |
| No nested forms introduced | Pass |
| Saved 22 px/dark settings survive reload; reset and Escape work | Pass |
| Late posts do not duplicate extension controls | Pass |
| Styling works while a slow image keeps the document incomplete | Pass |
| Dictionary scoping, routes and structure-only diagnostics | Pass |
| Manifest hosts/permissions and four-file ZIP contents | Pass |

Fixtures are self-authored. The stronger board fixture includes legacy header
nesting, context before content, native search, a collapsed composer, and a
moderation form. It was expanded after the first physical-phone preview exposed
extra whitespace not represented in the original fixture.

`npm run package` successfully builds `dist/kiwoun-0.1.0.zip` with the manifest,
dictionary, content script and stylesheet at the archive root.

## Live classic DOM audit

The existing local gateway authenticated classic Okoun and inspected home,
favourites, board, pagination/unread, search, and message structures with HTTP
200 and no detected challenge. Selector observations and uncertainties are in
[okounguts.md](okounguts.md). No test post or other account mutation was needed.

## Physical Pixel preview

Environment: Pixel 10a, Android 17, installed Kiwi reporting Chromium 137.
Native target: `https://www.okoun.cz/boards/nepotrebny_pokus`.

The phone screenshot inbox was checked over SSH; it contained one older,
unrelated screenshot. Current target screenshots were captured separately under
`/tmp`, not committed or attached to a GitHub release.

The bundled source was temporarily injected into the controlled board tab over
CDP. This is a **live rendering/interaction preview**, not an installed-extension
test on Kiwi. The preview has no extension storage authority.

- Vanilla had a 753 px layout viewport and desktop columns on the phone.
- Kiwoun established the device-width 374 px viewport; document width was also
  374 px, with 18 px post text and no nested forms.
- After live-specific fixes, the first post began at approximately 312 CSS px
  from the top of the document.
- The settings button opened its panel. Changing controls applied 22 px text and
  dark appearance. Escape closed it; reset restored defaults.
- The final header, first posts, settings and typography were visually inspected.
- The final preview was left at the test board in its default light/18 px state.
  Reload removes this temporary preview unless the extension is installed.

Native float-clearing `<br>` elements caused large empty lines in the original
phone preview. The fix scopes their removal to direct legacy layout/form
children; post content line breaks are untouched. Native favourite links are
reused as visible shortcuts, while all forms and controls retain their native
nodes. Native share controls remain available.

## Remaining coverage

- Installing/updating the ZIP in Kiwi and persisting settings across Kiwi restarts
  still require an on-device install check. Chromium's actual extension loading
  and storage persistence are covered by automated tests.
- Android software-keyboard/composer behavior, address-bar resizing, accessibility
  text scaling and every alternate native screen are not yet comprehensively
  tested.
- Anonymous direct HTTP inspection returned 403. Login hooks are based on the
  gateway's known native form selectors; anonymous live browser layout is not
  claimed verified.
- Posting, deleting, logging out and other real account actions were not executed.
  Tests verify structure, reachability and form ownership rather than a live write.
