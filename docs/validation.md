# Validation log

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
