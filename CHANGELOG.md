# Changelog

## 0.3.27-sliding.28 candidate

- Save verified empty topics as completed so club indexing can resume. Show
  the topic name when a scan stops on an unexpected response.

## 0.3.26-sliding.27 candidate

- Keep native Vzkazník search in the menu and the pager horizontal after
  clearing a correspondent filter.
- Add **Kategorie** and **Všechny kluby** under Témata. Search saved club
  records locally and build or update the topic index on demand.

## 0.3.25-sliding.26 candidate

- Keep native club form responses behind the themed pane until their compact
  layout is ready. Keep the action URL and status in place.
- Swap post menus for their native checkboxes during club moderation and block
  empty moderation submissions.
- Use a filled active tab in Kluby with the envelope pinned at the right.
- Align Vzkazník avatars by direction and add a correspondent filter backed by
  native Okoun search.

## 0.3.24-sliding.25 candidate

- Recover native login from an expired favourites session and keep a draft or
  native POST response available while signing in separately.
- Match the Vzkazník reading layout to club posts. Move native search and
  selection into the toolbar menu, and put the original message actions behind
  a per-message menu.

## 0.3.23-sliding.24 candidate

- Prepare a club or thread as it slides in. Slow pages show a themed loading
  surface until the requested frame is ready.
- Add a Vzkazník envelope to Kluby and club navigation. The native message page
  gets a compact toolbar and portrait message layout.

## 0.2.30

- Add **Nedávné** to the favourites drawer, with up to 12 recently visited
  clubs saved in the browser.
- Reuse Okoun's unread shortcuts for recent favourites and restore the
  selected list, filter, and row when going Back.

## 0.2.29

- Open Okoun sign-in from favourites when the session has expired.
- Keep unsent posts in place and offer sign-in in a separate tab.

## 0.2.28

- Save one reading bookmark per club from the post menu.
- Continue from **Čtení**. A post on the page opens in place, and an older
  post opens through Okoun's direct context link.

## 0.2.27

- Rename the reading preference to **Vždy přeskočit na první nepřečtený příspěvek**.
  With it off, favourites names open the newest post and unread counters open
  the oldest unread post. Both use Okoun's dated unread target when appropriate.
- Keep the native date cursor so that reloading opens the same historical page.
- Restore a club's post and viewport offset on browser Back.

## 0.2.26

- Reserve one toolbar row while the header is being prepared. Reading can
  start immediately, even with images still loading.
- Show native navigation if startup takes more than 1.5 seconds.
- Move the toolbar, menus, club tools, and pagers into a dedicated script.

## 0.2.25

- Open post images in a full-viewport viewer with pinch, pan, and double-tap
  between fit and 100%. Close to return to the same spot in the post.

## 0.2.24

- Open reply ancestry inline from the avatar strip. Show the available
  ancestors immediately and use **Načíst další** for older batches.
- Load older authors' avatars and reuse successful lookups on the current
  page. Keep Okoun's native thread link in the post menu.

## 0.2.23

- Remove the browser focus rectangle from posts focused by the unread jump.
  Keyboard controls and deliberate post highlights keep their indicators.

## 0.2.22

- Use the compact header on favourites and other pages with the standard
  Okoun header.
- Add **Kompaktní záhlaví** in reading settings. Turn it off to use Okoun's
  native navigation on the next page open.

## 0.2.21

- Hide linked custom user appeals in post headers and size timestamps to
  show the full label alongside the permalink.

## 0.2.20

- Keep the author on one line in native inline reply quotes, use a 22 px
  avatar, and make the quoted text full width.

## 0.2.19

- Show compact Czech relative timestamps. Tap a date to switch all post
  headers and reply previews between relative and exact dates. The choice is saved.
- Keep the original Okoun permalink on the adjacent **#** link.

## 0.2.18

- Move favourites loading, sorting, and return behavior into a dedicated script.
- Verify the live favourites and loaded-thread round trip in Kiwi and record
  the desktop dock request baseline.

## 0.2.17

- Hide custom user descriptions in post headers to give authors and dates more room.

## 0.2.16

- Remove underlines from club names and unread shortcuts in the favourites drawer.

## 0.2.15

- Browser Back from a club opened through favourites restores the drawer's
  filter, sort, scroll position and focus on the selected club or unread link.
  Closing the drawer dismisses that saved view locally.

## 0.2.14

- Return to the originating post and viewport position when closing a loaded
  thread, even if content moved while the thread was open.
- Mark unavailable unread counts in favourites with a question mark and keep
  the club list and native unread shortcuts usable.

## 0.2.13

- Fix the favourites drawer on Kiwi builds without `URL.canParse`. The
  same compatibility fix applies to older reply preview images.

## 0.2.12

- Soften the light and dark palettes. Unread posts are lighter than the page in
  every appearance, including both device modes.
- Add **Klasický Okoun**, using the native blue frame, pale blue reading area,
  deep blue links, and an amber submit button.
- Include the responsive toolbar, desktop favourites dock, and reply ancestry
  and loaded-thread controls from the current development branch.

## 0.2.11

- Filter the favourites drawer by club name, with or without accents.
- Switch between Okoun's order and Czech alphabetical order. The selection
  persists locally and both native club links and unread shortcuts stay available.

## 0.2.10

- Expand a reply’s parent at full width when it is already on the page.
  Keep the original link available and use an avatar from the loaded image.

## 0.2.9

- Focus the oldest unread post on the loaded club page. The existing reading
  preference still controls the jump.

## 0.2.8

- Open favourite clubs from a compact drawer with native board and unread links.
- Focus the newest unread post on normal club entry, with an opt-out in Čtení.
- Put a live font slider and exact pixel field first in reading settings.

## 0.2.7 — 2026-11-29

- Compact toolbar overflow with reading settings first, then club tools, native
  navigation/account disclosures and explicit moderation controls.
- Preserve original site search, links, account and logout nodes/handlers. Native
  login fields stay visible in overflow for signed-out pages.
- Remove redundant native search-button wrapper borders inside navigation.
- 31 automated checks pass, including compact-menu and anonymous form coverage.
  Installed Kiwi checks verify a 269 px menu without scrolling, preserved query
  text and native controls, and focused reading settings with no account writes.

## 0.2.6 — 2026-11-29

- Open the existing main composer when tapped before native toggle handlers bind,
  using its verified local disclosure classes. Preserve native close/reopen,
  form nodes and drafts, and prevent an unhandled `#` jump.
- Separate club search from club information in toolbar overflow, add visible
  labels without replacing existing labels/accessible names, and focus the
  native search input on opening. Preserve the original GET form and values.
- Extend read-only Okounguts 0.2.1 with native composer disclosure/toggle hooks.
- 29 automated checks pass, including delayed native binding. Installed Kiwi
  checks verify native search and composer/draft behavior without new writes.

## 0.2.5 — 2026-11-29

- Correct welcome handling for native empty ellipsis wrappers beside content.
  Expand presentation locally so paragraphs and images are no longer collapsed;
  description clicks send no native state request. Keep original controls reachable.
- Restore highlighted-post outlines and theme-aware ignored-post fades without
  revealing ignored content automatically. Improve club-info heading contrast.
- Fix native Prism code, token, gutter and language-label contrast in dark mode.
- Remove legacy padding from native inline reply `div.form` wrappers.
- Include the 0.2.4 candidate's helpers and wide-formula handling.
- Installed and tested in Pixel/Kiwi 137; one explicitly authorized native test
  post succeeded. 27 automated checks pass. See the validation log for limits.

## 0.2.4 — unpublished candidate

- Show the full native welcome description inside local club tools despite
  saved collapsed/ellipsis styling. Keep native state controls in a separate fold.
- Stop description clicks from bubbling into the native welcome state toggle;
  target handlers and default links remain active. Native classes stay intact.
- Add labelled, focusable scroll wrappers for wide KaTeX formulas, including
  dynamically inserted content. Apply table wrappers to welcome content too.
- Verified against synthetic Chromium fixtures; live testing deferred.

- Reviewed the owner-provided Okoun Night 0.5.0 archive and recorded useful
  presentation ideas, native hooks and verification limits.
- Expanded the read-only Okounguts API to 0.2.0 with local board tools,
  favourites row parts and highlighted/ignored/title post hooks.
- Added synthetic real-DOM coverage for scoped selectors, unchanged markup and
  field privacy. No visual or installed-extension changes in this review.

## 0.2.3 — 2026-11-29

- Recognize native board content after posting at `/postArticle.do` and other
  action-response URLs, preserving the compact toolbar and post headlines.
- Keep the result URL and native messages intact; no redirect or resubmission.
- Added an isolated real-form POST navigation regression test.

## 0.2.2 — 2026-11-29

Verified against the owner’s actual open Kiwi composer.

- Neutral composer surface with full-width fields and no legacy avatar gutter.
- Compact wrapping native format, send, preview and OPUc controls.
- Consistent SVG toolbar/post icons.
- Removed native Markdown paragraph padding at post edges.
- Regression fixtures now reproduce native composer and Markdown constraints.

## 0.2.1 — 2026-11-29

Post-first reading layout inspired by Bokounapp.

- One compact club toolbar with compose and overflow controls.
- Small 28 px avatars in post headlines; the body uses the full column width.
- Flat posts, subtle dividers and compact timestamps.
- Native post actions are controlled by each headline’s menu. Inline reply editors
  retain their native direct post parent and remain visible at full width.
- Stable public manifest identity prevents filename-dependent IDs in future builds.
- Secondary site and board controls move into toolbar overflow.
- Explicit local moderation mode reveals native selection controls.

## 0.1.0 — 2026-11-29

First portrait-focused classic Okoun extension.

- Bundled Manifest V3 CSS and early content scripts; no remote loader or cloak.
- Verified read-only Okounguts dictionary and field notes for native page parts.
- Readable single-column posts, wrapping links and fitted media.
- Local disclosures for secondary controls, with native forms preserved.
- Saved text-size and light/dark/system appearance preferences.
- Synthetic DOM tests, actual loaded-extension Chromium tests and ZIP packaging.

This is the first implementation, not full coverage of every classic Okoun
screen. See docs/validation.md for tested flows and remaining device checks.
