# Validation log

## 0.3.27-sliding.28 candidate — empty topic during indexing

All 75 automated checks passed. Wireless ADB transferred the ZIP to
`Download/kiwoun-0.3.27-sliding.28.zip` and its SHA-256 matched the build.

- The owner reported a repeatable stop after 12 indexed topics in Kiwi.
  Read-only gateway checks around that position found the empty native
  **Kluby na přesun** topic. It returned HTTP 200 with the normal authenticated
  page, the marking form and no club rows. The probe did not show a Cloudflare
  marker. The exact stopped topic in the owner's saved queue was not inspected.
- Preview 27 left every zero-row topic pending. Preview 28 checkpoints a
  verified empty native list and continues while malformed or unrecognized
  lists stop with the topic name. Tests cover continuing through the empty
  listing, preserving completed checkpoints across a restart and rejecting
  a listing with unrecognized club rows.
- The live probe was limited to directory pages around the reported stop.
  Completing the full scan in installed Kiwi remains an owner check.

## 0.3.26-sliding.27 candidate — Vzkazník and club directory

All 74 automated checks passed. The 14-file ZIP was sent to
`Download/kiwoun-0.3.26-sliding.27.zip` over ADB and its SHA-256 matched
the local build.

- In the owner’s Kiwi screenshot, clearing the correspondent filter left
  the compact toolbar and rows visible while the native search and a narrow
  pager overlapped. Read-only gateway inspection compared `/messages`,
  `/msgbox.do` and the correspondent GET. It confirmed the native GET
  search form under `.col > .search`. The sampled inbox did not have enough
  rows for the legacy pager. A GET to `/postMessage.do` returned HTTP 500.
  The isolated suite covers native-style POST results through submission.
- The reconstructed unfiltered fixture uses the legacy search wrapper, a
  relative native action and a narrow pager. Chromium verifies form
  ownership, hidden search during reading, and pager geometry at 320, 374,
  390 and 1280 CSS px.
- Synthetic directory checks cover explicit scan initiation, zero requests
  from typing, cancellation, restart/resume, deduplication, Czech search,
  incremental rename and removal, incomplete categories, clear, account
  mismatch, rate limiting and storage write failure. A 10,000-club test
  measures serialized size and caps displayed search results.
- Gateway reads were limited structural probes. No complete live index was
  built. Installed Kiwi and GeckoView verification remain pending.
  [Directory findings](club-directory.md)

## 0.3.25-sliding.26 candidate — native club actions, tabs and Vzkazník

All 69 automated checks passed on the final run. An existing favourites Back
fixture timed out on the first run and passed both in isolation and in the
full rerun. The 13-file ZIP was transferred by ADB to
`Download/kiwoun-0.3.25-sliding.26.zip` and its SHA-256 matched the local build.

- Managed iframe navigation keeps the same WindowProxy across native
  submissions. It now gates the replacement at pagehide and accepts readiness
  for the active document. The fixture held a parser-blocking resource in
  both accepted and rejected POST responses. The themed pane covered the
  replacement, an obsolete readiness signal could not reveal it, and each
  result kept its native URL after exactly one POST. A timeout reveals the
  native result if preparation fails.
- At 320 CSS px, moderation replaced the post menu with its checkbox.
  The fixture kept checked values across mode toggles, sent no request for an
  empty selection, and submitted exactly two selected IDs to the Mark Articles
  form. The native-style result stayed visible. The gateway account did not
  expose moderation controls in the sampled test club. No live deletion ran.
- The club track fixture exercised the inverted tab colors, pressed state,
  unchanged filters and scroll restoration. The envelope sits outside the
  horizontal strip.
- Vzkazník fixtures checked the signed-in avatar on the left for outgoing
  rows, the native avatar on the right for incoming rows, the filter and clear
  path, and the preserved native form flow. A live structural GET using
  `searchedUsers` returned both incoming and outgoing rows for the designated
  correspondent. That check did not send or delete messages.
- The owner screenshots and gateway supplied baseline observations. Rendering
  checks used the isolated Chromium/Playwright suite. Physical Kiwi checks
  of the installed candidate remain pending.
- The directory investigation covered three of the 58 native topics. See the
  measured request and storage budget before building an index.
  [Directory findings](club-directory.md)

## 0.3.24-sliding.25 candidate — expiry and Vzkazník

All 66 automated checks passed. The 13-file ZIP was transferred by ADB to
`Download/kiwoun-0.3.24-sliding.25.zip` and its SHA-256 matched the local build.

- Owner screenshots from Kiwi showed Kluby still open under the login fragment.
  The Chromium fixture reproduced the link pointing at the current URL with
  only a fragment change, including when the fragment was already present.
  The recovery opens a fresh native GET and preserves drafts and action
  responses by offering sign-in in a separate tab. The fixture covers a
  rejected login, an explicit retry and the return to a usable Kluby list.
  Sliding favourite snapshots now use the native account in the cache key.
  An expired response clears the current snapshot.
- The owner's Vzkazník screenshots showed the narrow metadata column, avatar
  gutter and always-visible delete controls. Live classic gateway inspection
  confirmed the nested avatar wrapper, metadata, mark form, search fields and
  collapsed composer. The revised fixture models those constraints with
  synthetic data. At 320, 374, 390 and 1280 CSS px it checks header height,
  28 px avatars, full-width bodies and subjects, and readable details for
  long names and unfamiliar dates. It also covers light, dark and Classic
  unread backgrounds.
- Fixtures exercised the original reply action, compose open and close with
  a draft, the search query with both fields, pager destinations, persisted
  checkbox state across selection-mode changes, and one native-style POST
  response with its URL and status preserved. The expiry fixture retains
  the draft returned by the simulated server and exposes a new-tab sign-in link.
- The Browser plugin was unavailable, so automated browser checks used
  Playwright/Chromium. Pixel Wireless ADB connected for file transfer.
  Kiwi's DevTools endpoint did not respond, so installed-candidate UI checks
  and the real two-account message exchange remain pending. No live messages
  were sent for this candidate.

## 0.3.23-sliding.24 candidate — loading and Vzkazník

All 64 automated checks passed. The 13-file ZIP was copied to Pixel Downloads
and its SHA-256 matched the local build. Wireless ADB later connected to the
Pixel 10a, and a second transfer verified the same archive at
`Download/kiwoun-0.3.23-sliding.24.zip`. On 2026-12-06 the owner reported
starting Kiwi testing. Results are pending.

- A Chromium touch fixture reproduced the previous destination at opacity 1 as
  the next slide started. The slot URL changed before the snap, but the old
  iframe stayed visible until the snap ended. Removing it at that point exposed
  the empty surface while the new iframe prepared. The fix replaces it before
  the snap and keeps the theme opaque while the frame prepares. The cue waits
  200 ms. A ready frame can reveal immediately, with a short fade when motion
  is enabled. Readiness from a replaced frame is ignored.
- At 390 × 844 CSS px, Playwright verified one request per club destination, an
  opaque light loading surface and a hidden unprepared iframe. A separate dark
  fixture checked reduced motion, Back during loading and the native fallback
  after a failed navigation. The existing sliding tests cover touch cancellation,
  refresh, preserving the club draft and returning from a thread. The Browser
  plugin was unavailable, so the checks used the project's Chromium suite.
- Authenticated classic gateway inspection confirmed the message layout, native
  composer disclosure and GET search plus the distinct compose and mark POST
  forms. The fixture verified that Vzkazník opens without a background request,
  the native indicator can supply an unread dot, Back returns to Kluby, and
  reply keeps the native recipient and subject. It also verified search,
  selection ownership, pagination visibility, a single explicit submit, and a
  login response retaining a draft that the fixture server returned.
- The gateway authenticated the two configured identities on different
  frontends. Only one was available in classic Okoun through the gateway,
  which has no private-message write operation. The two-way live test remains
  pending. The preview does not save
  private drafts itself. Recovery when a real expired-session response omits
  the draft remains unverified.
- On physical Kiwi, repeat club and thread switches, refresh and Back on slow
  and fast links in light, dark and Classic themes. Verify the compose and
  result layout, delivery both ways, unread transitions, reply prefilling,
  search, and account isolation with the two designated profiles.

## 0.3.22-sliding.23 — signed-in landing and favourites management

- On 2026-12-06 the owner reported that Sliding Preview 23 worked well and mentioned further tweaks. The report did not specify which device flows were exercised.
- The automated suite passed all 60 checks for Preview 23. The signed-in mobile fixture verifies that the favourites response opens directly in Kluby without a second favourites request. It also exercises **Správa oblíbených** and the **‹ Kluby** return link.

## 0.3.12-sliding.13 — reveal prepared panes

Pixel Kiwi showed no unprepared frames during a Home pull refresh or Club entry. The probe observed four Home frames and seventeen Club frames before setup, with the embedded page hidden in all of them. The refreshed Home rendered the compact header and kept the native directory hidden.

## 0.3.11-sliding.12 — club startup and inline images

The Chromium startup fixture nests the masthead in an extra wrapper and delays parsing. It checks the masthead, club title, settings, context and welcome area before the toolbar mounts. The touch fixture opens the viewer from a post image, closes it and drags across the same image to return to Kluby.

## 0.3.10-sliding.11 — refresh arrow and compact startup

Chromium touch tests checked the circular arrow before and after the refresh threshold and confirmed that only a completed pull requests favourites. The startup fixture held a parser-blocking script past the old deadline and verified that the compact toolbar was the first visible header. The plain-Okoun link opened a new tab with neither the extension toolbar nor its CSS.

## 0.3.9-sliding.10 — pull to refresh

On Pixel Kiwi, a short pull on Home cancelled and a longer pull refreshed Home inside the track. Checked refresh of the favourites list, a direct club and its loaded frame. A temporary draft blocked refresh, and a subsequent pull fetched the club with GET. The Chromium fixture checks that a short pull leaves the request count unchanged and a full pull retrieves favourites once.

## 0.3.8-sliding.9 — Home navigation

On Pixel Kiwi, checked the centered Home title and tapped both directions. Kluby still populated Aktuální after hiding the directory on Home. Opened club search through the menu and checked the native create-club link. Also opened Home from a club and tapped Kluby inside the embedded Home page.

## 0.3.7-sliding.8 — return to the originating post

On Pixel Kiwi the thread-header avatar button returned to the visible, focused source post and preserved the club draft. Browser Back then reached Kluby. The Chromium fixture opens the same thread from two different posts and verifies each return without another club or thread request.

## 0.3.6-sliding.7 — thread header

Installed in Pixel Kiwi. Opening a post’s avatar strip displayed the selected cue beside the club name and retained it when reopening the loaded thread. Checked that Club and Thread hide the favourites star and that the pencil and menu retain adjacent 44-pixel touch targets.

## 0.3.5-sliding.6 — club list position

On the Pixel in Kiwi, switching between Aktuální, Nové and Témata restored each filter and vertical offset. A topic’s club list retained its own filter separately from the topic index. A Chromium fixture also exercised two long filtered lists at different offsets.

## 0.3.4-sliding.5 — unified club lists

- Installed in Pixel Kiwi. The native home page supplied 20 active discussions,
  20 new clubs and 58 topics. Opening a topic populated club rows. Opening
  Aktuální from a directly loaded board also worked.
- On the device the tab strip measured 416 CSS pixels inside a 354-pixel row.
  A horizontal touch scrolled the labels and kept Kluby active.
- A post’s avatar cue opened its native thread. Back retained the club draft.
  A bare forward swipe in Club kept the club active, and another cue tap
  reopened the thread. Stepped swipes between Club and Kluby tracked within
  one CSS pixel in this run.

## 0.3.3-sliding.4 — slow swipes and favourites sorting

- On the Pixel in Kiwi, the previous preview fell up to 87 CSS pixels behind
  a stepped horizontal touch originating in Club. The same input tracked the
  finger throughout after measuring movement relative to the outer viewport.
- Repeated the slow swipe from Club to Favourites, Favourites back to the
  loaded Club, and Club to its loaded Thread. Switched through all five sort
  options with the cached list and verified that sorting made no favourites request.

## 0.3.2-sliding.3 — persistent five-pane track

- Installed on Pixel 10a in Kiwi 137. Home, Settings, Favourites, Club,
  and Thread shared one outer document for the entire round trip.
- Held a swipe midway between Home and Favourites. The adjacent slot showed
  its placeholder and made no favourites request. The cached list appeared
  after the snap. A swipe originating inside the club returned to Favourites.
- The live test club and its thread each made one native GET. Browser Back
  returned from the thread to the same club frame and retained a temporary
  unsent draft. No form was submitted.
- The Chromium fixture also verifies the uncached path. The first favourites
  request starts after the snap, and the native unread link focuses the
  oldest unread post in the club frame.

## 0.3.1-sliding.2 — cached panes on the Pixel

- On Pixel 10a with Kiwi 137 at 374 CSS px, the previous preview changed
  pages without animation. Kiwi did not supply navigation activation for
  the tested native transitions.
- Installed this preview through the Kiwi file picker. In a separate live
  Okoun tab, swiped left from Home, opened the native test club, and held
  the return gesture mid-swipe. The club was still loaded with its left
  edge 155 CSS px from the screen edge. The cached favourites list was
  visible beside it. The next right swipe uncovered the real Home page.
- The whole round trip made one favourites GET. The Chromium fixture also
  checks short-drag cancellation, unread focus, restoration of the selected
  link and filter, and reduced motion.

## 0.3.0-sliding.1 — portrait navigation preview

- A 390 CSS px Chromium fixture exercises Home → Favourites → Club with
  native links. The oldest unread post has focus before the incoming slide.
  Explicit Back restores the originating unread link even when the club name
  has the same URL.
- Simulated touchscreen gestures cover short drag cancellation and
  long swipes in both directions. Reduced motion skips the slide.
- The preview uses browser View Transitions when both documents are ready
  and animates the incoming page after layout and scroll restoration when
  the browser captures early. Physical Kiwi verification is pending.

## 0.2.30 — recently visited clubs

- At 390 CSS px, the browser fixture verifies that a repeat visit moves the
  club to the top without duplicating it. Recent favourites use the native
  unread link already loaded by the drawer's two existing GETs.
- Browser Back restores the Recents list, an accent-insensitive filter, and
  focus on the unread shortcut that opened the club.
- Physical Kiwi verification is pending.

## 0.2.29 — favourites sign-in

- At 390 CSS px, Chromium fixtures verify that tapping favourites focuses the
  native sign-in form when the current page is signed out, without fetching
  the favourites list. A stale signed-in page opens the native sign-in page
  after a 401 or a favourites response containing the login form.
- A draft keeps its text and gets a sign-in link that opens in a new tab.
  An ordinary list failure still shows the original load error.
- Physical Kiwi verification is pending.

## 0.2.28 — reading bookmarks

- At 390 CSS px, isolated Chromium saves a bookmark from a post menu,
  resumes on the same page while preserving a draft, and resumes an older
  post with one native context request. The round trip verifies that each
  club has its own bookmark, a new selection replaces it, and removal
  survives a reload.
- Physical Kiwi verification is pending.

## 0.2.27 — favourites entry and browser Back

- Read-only inspection through the classic gateway confirmed date cursors in
  native favourites counters. A dated test-board GET included the post at the
  exact cursor and excluded it when the cursor moved one second later. Okoun
  removed the query from the visible URL in both cases.
- At 390 CSS px, isolated Chromium checks the full favourites page and drawer.
  A dated count loads the page containing the oldest unread post with one board
  request. With the preference off, the club name focuses the newest post.
  Reload retains the dated page even when the native script clears its query.
- A separate cold Back fixture inserts 420 px above the saved post between
  navigations. Back restores the same post to its previous viewport offset
  and preserves the existing native history state.
- The newest build still needs an installed Kiwi check.

## 0.2.26 — header startup

- In Chromium, holding the parser on a script leaves the post content visible
  and reserves 48 CSS px for the header. Releasing the parser shows the compact
  toolbar. Holding it through the timeout shows native navigation for that page.
- The slow-image fixture verifies that the toolbar is ready while the image
  request is still outstanding. The native-header preference, form ownership,
  and compact menu flows are covered by the existing suite.

## 0.2.25 — post image viewer

- Adapted Bokounapp's fit scale, centroid zoom, and pan bounds for browser
  pointer events. Fotki's pointer-driven panning was the desktop reference.
- At 390 CSS px, Chromium tests use real touch dispatch to check double-tap
  between fit and 100%, pinch, and one-finger panning. They also verify
  native destination links, keyboard opening and closing, scroll position,
  and history length. Reviewed screenshots at fit and 100%.
- The viewer uses a native modal dialog for platform close requests.
  Physical Android Back and gesture checks in Kiwi are pending.
  [Chrome dialog close requests](https://developer.chrome.com/blog/new-in-chrome-120)

## 0.2.24 — inline reply ancestry and older avatars

- The Chromium fixtures open a ten-post chain already on the page with a
  single avatar tap. The club and current draft stay in place, and Okoun's
  native thread link remains in the post menu.
- Older replies load in groups of at most three requests per tap. The
  fixture follows 15 older posts, removes **Načíst další** at the root and
  verifies that a circular chain stops.
- Older avatars appear in both the card and the avatar strip. Reopening
  the same preview reuses the successful per-page lookup.

## 0.2.23 — unread jump focus

- Inspected the Pixel's current Kiwi screen over cellular through Shizuku.
  The focused unread post had a browser focus rectangle around the full post.
- The Chromium unread-entry fixture verifies that the jump still focuses
  the oldest unread post, its outline is gone, and Tab moves to a visible
  focus indicator on a control inside the post.

## 0.2.22 — compact site header and native fallback

- The live Kiwi favourites page at `/fav/topics` had a standard native
  header but previously missed the compact toolbar. Installed the update and
  verified the toolbar on a separate live favourites tab at 374 CSS px.
- Disabled **Kompaktní záhlaví**, reopened the page, verified native
  navigation and the favourites form, then re-enabled it. The existing user
  tab was preserved. No favourites form was submitted.
- Chromium covers current and legacy favourite routes, a site route with a
  compatible header, the automatic fallback when the logo is missing, and
  saving the preference without navigating away from a draft.

## 0.2.21 — linked appeals and timestamp width

- In the current live Kiwi tab, linked user appeals used a separate
  `a.hpdescr` element. The timestamp also clipped when that element was absent.
  The in-place preview hid linked appeals and gave the timestamp its full
  intrinsic width. Visible date labels fit and the page measured 374 CSS px
  across, matching the phone viewport.
- The Chromium timestamp fixture includes native width constraints and a
  linked appeal. It verifies unclipped exact labels at 320 px, an intact
  author profile link, and an unaffected link in the post body.
- Installed the ZIP and verified on a synthetic board in Kiwi at 374 px
  that both timestamp styles fit and the linked appeal is hidden.

## 0.2.20 — native inline reply quote

- Inspected the current live Kiwi tab at 374 CSS px. Native reply quotes
  reserved a desktop gutter and date column, splitting the author across
  four lines and leaving a 50 px avatar. Applied a CSS preview in place.
  The author fit on one line, the avatar box measured 22 px, and the quoted
  body used the full quote width.
- Installed the ZIP and checked the same geometry on a synthetic board in
  Kiwi. Chromium covers the legacy gutter, author, and quoted body at 320 px.

## 0.2.19 — shared timestamp style

- Confirmed that the live Okoun permalink uses Czech dates with a written
  month and seconds. The formatter interprets that wall time in Prague and
  keeps the original timestamp and destination on the native link.
- At 320 CSS px in Chromium, tapping a reply preview timestamp changes all
  rendered timestamps. Exact dates fit without horizontal overflow and the
  choice survives reload. The native **#** link still navigates to the post.
- Installed the final ZIP on Pixel and verified the shared toggle, reload
  persistence and original link on a synthetic board in Kiwi at 374 CSS px.

## 0.2.18 — live reader round trip and favourites module

- On Pixel 10a in Kiwi 137 at 374 CSS px, verified the live Okoun sequence
  on 0.2.17 using a favourite with no unread shortcut. The loaded-thread Back button
  kept the starting post position and local unsent draft. Android Back
  restored the original favourites document from the back-forward cache
  and restored filter and selected-link focus. No form was submitted.
- On desktop Chromium, the dock fixture observes one all-favourites GET and
  one unread-favourites GET on first open and again on club navigation. Both
  endpoints stay idle after the dock is closed and the page reloads.
- The extension ZIP includes `favorites.js` between Okounguts and the
  reader entry script. The Android asset task reads the same manifest list.
  Installed 0.2.18 on Kiwi and verified the synthetic unread-link round trip
  through the thread Back button and the phone's Back action.

## 0.2.17 — post header descriptions

- The current live Kiwi tab showed custom text in the native `.meta > .descr`
  span. Previewed the rule on that document without reloading. The span stopped
  taking header space and author names and dates were visible at 374 CSS px.
- Installed the ZIP and verified on a synthetic board in Kiwi 137 that the
  description is hidden in the header and remains visible in the post body.
  The Chromium suite also covers this at 320 CSS px.

## 0.2.16 — favourites link styling

- On the Pixel in Kiwi 137 at 374 CSS px, verified the live favourites list
  renders club names and unread shortcuts without underlines. The full-page
  link remains underlined and Tab still shows the focus outline.

## 0.2.15 — favourites return

- At 390 CSS px, isolated Chromium followed the original unread shortcut,
  used Back, and verified the restored filter, sort, scroll and link focus.
  The test verifies one native history entry for the club navigation,
  preservation of existing site history state, and dismissal of the drawer
  without navigating. Forward and Back leave the dismissed view closed.
- Installed the ZIP as an update on the Pixel 10a. In Kiwi 137 at 374 CSS px,
  synthetic Okoun responses exercised favourites → unread club → loaded
  thread → club → favourites. The thread Back button restored post position
  and kept an unsent draft. The phone's Back action restored the drawer and
  focused the same unread shortcut. Kiwi reported a `back_forward` navigation.
- The round trip used fixture responses. Live-account behavior and a
  back-forward cache hit remain outside this verification.

## 0.2.14 — thread return and unread count availability

- The Chromium thread fixture inserts 180 px above the originating post while
  the thread is open. **Zpět do klubu** restores its viewport offset and opener
  focus. A second open and Escape returns to the same place. The draft, native
  post nodes, original URL and request count are preserved.
- The favourites fixture checks an unavailable unread response at 390 px.
  The drawer keeps the club and its native unread shortcut, labels an
  unknown count, and places the known unread row first in count order. A
  successful refresh still treats an absent board as having no unread posts.
- Installed Kiwi verification is pending.

## 0.2.13 — favourites on Kiwi

- Reproduced on Pixel 10a in Kiwi 137 with the installed development build
  reporting 0.2.11. Both live favourites endpoints returned valid HTML, but
  the extension's isolated world had no `URL.canParse` and the drawer failed.
- Providing that API temporarily in the same document made club rows and
  native unread shortcuts appear. It was removed after the diagnostic.
- The packaged fix uses the URL constructor with exception handling. An
  isolated Chromium regression removes `URL.canParse` from the extension's
  world and verifies that the drawer skips malformed and external links.
- Updated the existing Kiwi extension to 0.2.13 via ZIP and confirmed only one
  copy was enabled. At 374 CSS px, the live homepage favourites drawer loaded
  club links and unread shortcuts. Filtering and closing worked on the same
  URL without errors. The existing Okoun tab was preserved.

## 0.2.12 — reader palettes

- The classic gateway reported the native blue frame, pale blue reading area,
  deep blue links, and amber composer on the test board. The extension palette
  adapts those colors to the compact layout.
- Playwright verified that the unread surface has higher relative luminance
  than the read post, page, and toolbar in all appearances, including both
  device modes. Unread text and links meet 4.5:1 contrast in the fixture.
- Reviewed 390 px screenshots for light, dark and Classic Okoun, and a 1280 px
  Classic Okoun screenshot. The Classic theme survives reload. Installed Kiwi
  rendering is pending.

## 0.2.11 — favourites filtering and sorting

- Isolated Chromium with a synthetic favourites response exercises the drawer
  at 320 and 1280 CSS pixels. It covers Czech order including H → Ch → J,
  accent-insensitive filtering, the no-match state, original unread links,
  sort persistence across reload, and one GET per opening.
- Live rendering with an installed Kiwi update is pending.

## 0.2.10 — inline reply preview

The Chromium fixture covers loaded and missing parents, full width at 320 px,
unchanged URL and native actions, and zero requests when expanding or closing.
The live test board returned no parent links. The gateway could not sign in for
a broader markup check. Installed Kiwi verification is pending.

## 0.2.9 — oldest unread on entry

The entry fixture places the oldest unread article after a newer unread article
in the DOM and verifies that the oldest one receives focus. Direct post links,
paging and the saved opt-out still take precedence. The Android APK builds
and passes lint. The updated APK is staged locally for the next phone test.

## 0.2.8 — club switching, unread entry and font sizing

33 automated checks passed. Fixtures verify one favourites GET on explicit open,
separate native destinations, Escape focus restoration, newest unread selection,
position exceptions, slider focus and persistence of the exact size and switch.
Two authenticated gateway GETs to classic `/fav/topics` returned identical
board links and unread labels. Live unread shortcuts used the native `f` query
parameter. The drawer keeps those URLs intact. Android build and lint passed.
The APK update installed on the Pixel. Live interaction checks are deferred
until the owner is home. Both packages are in Pixel Downloads.

## 0.2.7 — compact overflow, 2026-11-29

`npm test`: **31 pass** (seven Node checks, twenty-four isolated Chromium 145
checks). The new compact-menu check uses a 320 × 640 px viewport, verifies that
closed sections fit without scrolling, then opens native navigation/account
controls, retains a typed directory query and the original form nodes, and opens
reading settings without submitting a form. An anonymous fixture verifies that
login fields remain visible inside overflow with their native form owner. No
live account was logged out or changed to manufacture that state.

Reconnected Pixel after Wireless ADB changed ports; verified the expected Android
device and `com.kiwibrowser.browser` before reading targets. Installed the ZIP
through Kiwi's actual file picker and retained one enabled Kiwoun 0.2.7 under its
stable ID. Used a fresh dedicated test-board tab, preserving earlier tabs/drafts.

Installed-build results at a 374 px portrait viewport:

- Default overflow panel client height and scroll height were both **269 px**.
  Global directory search and signed-in account details were collapsed; reading
  settings and club search were immediately reachable. Document width was 374 px.
- Native directory search retained its original node/form and temporary query
  across disclosure close/reopen. Cleared only that exact test string afterward.
- Account/logout nodes retained identity. Opened disclosures only; no logout,
  login, native form submission or account preference change was performed.
- Reading settings opened with focus on its original dialog title. Closed it
  without changing the owner's stored appearance/size preferences.
- Observed zero page exceptions and zero article/message/welcome/favourite/
  moderation/login/logout POSTs. No additional test post was needed.

Browser plugin unavailable; used the existing Playwright setup for fixtures and
verified Kiwi CDP for installed-build checks. Visually inspected both screenshots
outside Git. `npm run package` and `git diff --check` pass. Anonymous behavior is
fixture-only; existing native KaTeX/ignored-state coverage limits remain.

After QA, temporary picker XML and debugging forwards are removed, auto-rotation
is restored, and the dedicated tab shows the compact menu. Earlier tabs are kept.

## 0.2.6 — early composer and native club search, 2026-11-29

`npm test`: **29 pass** (seven Node checks, twenty-two isolated Chromium 145
checks). The main-composer fixture now uses the live `.col`/`.exp` parent layout.
A delayed-binding test opens and fills the editor before any native toggle
handler exists, verifies no hash jump or submit, then attaches the handler and
checks native close/reopen with the same form and retained draft. This resolves
the early-handler limitation identified in the 0.2.5 fixture coverage.

Search checks cover a separate disclosure, visible associated labels, retained
native accessible names, opening focus, field/form ownership, retained query
values across Escape/menu reopening, and 320/390/412 px document widths.
Existing rendering, post-result, reply, state, storage and slow-resource checks
continue to pass. Browser plugin unavailable; used the existing Playwright setup.

Installed `kiwoun-0.2.6.zip` through the actual Kiwi picker, retaining the stable
extension ID and one enabled Kiwoun. Verified browser identity before reading
targets. Used a fresh dedicated test-board tab, preserving earlier tabs/drafts.
At a 374 px portrait viewport:

- Opening **Hledat v klubu** focused the native words input. Both original inputs
  had the intended visible labels. Text-field and form widths matched at about
  333 px; document width remained 374 px.
- The original form retained GET and `/boards/nepotrebny_pokus`. Submitting its
  own native button with the existing test marker found `article-1074846897`,
  retained the query and compact toolbar, and caused no horizontal overflow.
- The original composer textarea opened/focused at about 351 px, matching its
  form. Repeated pencil use retained its node, visibility and our unsent draft.
  Cleared only that exact test string before returning to a normal board GET.
- Observed zero page exceptions and zero article/message/welcome POSTs. No new
  post, reply or account preference change was needed.

Visually inspected synthetic and real Kiwi search screenshots outside Git.
The deliberately delayed-native-handler branch is fixture verified; it was not
artificially induced on the phone. Normal native composer and search are verified
in the installed ZIP. Native KaTeX and real ignored states retain their earlier
coverage limits. `npm run package` and `git diff --check` pass.

After QA, auto-rotation is restored, temporary picker XML and debugging forwards
are removed, and the dedicated tab remains at the existing test post. Earlier
user tabs remain intact.

## 0.2.5 — installed Pixel/Kiwi and authorized post, 2026-11-29

The owner reauthorized live testing and posting in `nepotrebny_pokus` after
joining Wi-Fi. Reconnected the already-paired Pixel through Overture's Wireless
ADB helper. Verified CDP identity as `com.kiwibrowser.browser`, Kiwi/Chromium 137,
before accessing page targets. Kept the existing user tab intact and created a
dedicated native test-board tab. Imported the ZIP through Kiwi's actual Extensions
file picker; the stable extension ID retained one enabled Kiwoun, version 0.2.5.

Live inspection found three gaps in the earlier synthetic constraints:

1. The welcome's ellipsis wrapper was empty and beside `.content`. Guarding only
   that wrapper did not guard description clicks. Native `.col` also flattened
   paragraphs and hid images. 0.2.5 guards the actual content and uses local
   `.exp` presentation; native forms/handlers are retained separately.
2. Native Prism CSS gave code black text, a pale gutter and a dark language label
   on Kiwoun's dark background. Scoped overrides now use the reader palette.
3. Native inline Reply uses a padded `div.form`, not a form element. Resetting
   that wrapper increased the actual editor from about 270 px to the full 351 px
   post width, preserving the unsent test string. The final ZIP verifies this
   without a temporary preview stylesheet.

Observed installed-build results at a **374 px portrait layout viewport**:

| Flow | Evidence |
| --- | --- |
| Welcome reading | Actual description height and scroll height both 1676 px; images no longer hidden by collapse rules. Clicking content/ellipsis generated **zero** welcome-state requests. Original control form remains in its own fold. |
| Native post | One clearly labelled test post, `article-1074846897`, submitted once with Markdown format. Observed exactly **one** POST to `/postArticle.do`; verified the new post and retained action URL, compact toolbar, subject, headline and direct-parent actions. No refresh or retry. |
| Wide native code | About 351 px viewport over 2278 px content, with successful local horizontal scrolling; document width stayed 374 px. |
| Native KaTeX | The sample's dollar-delimited expression remained text; no `.katex-display` was generated. Formula-region behavior remains covered by fixtures, not claimed live verified. |
| Native highlight | A subsequent normal GET to the board with the test-post fragment activated native `.hilited`; the theme-coloured outline remained visible. |
| Final code contrast | Code text matched the reader text colour; code and gutter matched the dark surface; language label used muted readable text. |
| Main composer | Settled native toggle opened the editor at about 351 px, matching the form; focus reached the original textarea. |
| Native inline reply | Original actions stayed a direct post child; editor width matched the 351 px post, and our unsent test string stayed visible after closing the menu. Cleared only that exact test string and closed the reply using its native control. No reply submit. |
| Runtime | Follow-up composer/reply/highlight checks observed zero page exceptions and zero additional article/message/welcome writes. |

An initial immediate composer measurement happened before native expansion was
ready and returned zero width. The follow-up waited for native initialization and
verified the actual visible, focused editor. An extremely early compose tap before
Okoun's native handlers initialize remains outside the supported interaction proof.
No account ignore/moderation preference was changed to manufacture post states.
Ignored-post behavior is checked against native CSS/handler source and synthetic
reveal fixtures; highlighted state is live verified.

`npm test`: **27 pass** (seven Node dictionary checks, twenty isolated Chromium
145 checks). Fixtures now reproduce sibling welcome markup, hidden native submit
controls, collapsed children, Prism defaults, and the native reply wrapper.
`npm run package` and `git diff --check` pass. Pixel screenshots and CDP reports
stay in `/tmp`; no private text, profile data or screenshots enter Git.

The final ZIP was reimported and checked from a fresh normal board GET. The
dedicated test tab remains at the test post; the earlier user tab is preserved.
Phone auto-rotation is restored and test debugging forwards are removed after QA.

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

- ZIP installation/update is verified in actual Kiwi through 0.2.5. Persistence
  across a full Kiwi restart still needs a physical check; automated Chromium
  tests cover storage and reload persistence.
- Android software-keyboard/composer behavior, address-bar resizing, accessibility
  text scaling and every alternate native screen are not yet comprehensively
  tested.
- Anonymous direct HTTP inspection returned 403. Login hooks are based on the
  gateway's known native form selectors; anonymous live browser layout is not
  claimed verified.
- One owner-authorized native post is verified above. Deleting, logging out,
  changing ignore/moderation preferences and other account mutations were not
  executed. Fixtures cover structure, reachability and form ownership for those
  controls, not server-side outcomes.
