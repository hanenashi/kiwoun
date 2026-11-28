# First-release validation — 2026-11-29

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
