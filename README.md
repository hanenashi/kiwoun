# Kiwoun

## Sliding navigation preview

This branch builds **Kiwoun Sliding Preview**, with its own extension identity.
Disable regular Kiwoun before enabling the preview. To return to the regular
build, disable the preview and re-enable Kiwoun. In chat, say **back to stable**.

On a narrow touch screen, **Čtení · Okoun · Kluby · Klub · Vlákno** are five
slots on one horizontal track. Home centers Okoun between two tappable directions, ‹ Nastavení and Kluby ›. The Kluby pane holds the club lists. The Home checkbox hides the news pane and puts Kluby next to Settings. Open the three-dot menu to search for clubs or create one. Swipe between panes. Tap the avatar strip ending in › to enter a thread. Long-press an avatar strip to switch all strips to ⌄ and open reply context inline. Long-press again to return to sliding threads. Club and thread links start loading the requested page as the track slides.
The destination uses the current theme while preparing and shows a small
loading cue if it takes more than 200 ms. Čtení starts with the live font-size
controls. Kluby has horizontally scrollable list tabs for favourites, active discussions, new clubs, recently visited clubs and the topic directory. Topic club lists load when selected. Favourites reuses the cached list and refreshes with a downward pull.
Its sort menu remembers your choice of Okoun order, Czech alphabetical order,
unread first in either order, or highest unread count. Nedávné keeps visit order. The tab row stays visible while scrolling. Each list, including individual topics, remembers its filter and vertical position for the current page session. When you return from a club to Kluby, Kiwoun updates the unread counts using Okoun’s favourites list. A signed-in favourites response opens directly in Kluby. The native editing form is available under **Správa oblíbených**, with **‹ Kluby** to return.

Selecting a club or native thread opens Okoun in its own slot. The thread header repeats up to four avatars from the tapped strip beside the club name. Tap those avatars to return to the originating post in Club. In both reading panes the pencil and menu sit together, and a swipe back from Club opens Kluby. Returning
to the club keeps the native page and its unsent draft in place. Browser
Back steps through the slots you visited. The address bar shows the outer
document; Okoun's links and forms inside a slot retain their native targets.
Pull down at the top of Home, Kluby, Club or Thread and release when the circular arrow changes colour to refresh the current pane. Kiwoun silently saves one draft per club in extension-local storage. A main draft is filled on return. A reply draft is filled when its reply editor opens. Turn off draft saving in Settings to clear saved drafts and discard the current draft when leaving. Removing the extension clears its saved drafts. Short drags cancel and reduced motion keeps navigation instant.

The envelope in **Kluby** and the club toolbar opens **Vzkazník** as a
native Okoun page with the compact message layout. A dot appears when the
current native header signals new messages. Open **Účet a zprávy** in the
menu for the original link. Use browser Back to return or **‹ Kluby** to go
directly to the club list. The inbox keeps Okoun's compose, reply, search,
selection and paging controls. **Hledat ve vzkazech** and **Vybírat vzkazy**
are in the toolbar menu. Each message has a compact header and its own
actions. Outgoing rows show your avatar on the left. Incoming rows show the
sender avatar on the right. Tap a correspondent's name to use Okoun's native
history search. **Zrušit filtr** clears the correspondent and keeps the text
query. The pencil opens or closes the native composer. If a session expires,
**Přihlásit se na Okounu** opens a fresh native login page. An existing draft
or POST response can stay in its tab while sign-in opens separately.

### Builds and testing

| Build | Get it |
| --- | --- |
| Regular Kiwoun 0.2.30 | [Download the ZIP](https://github.com/hanenashi/kiwoun/releases/download/v0.2.30/kiwoun-0.2.30.zip) |
| Published Sliding Preview 23 | [Download the ZIP](https://github.com/hanenashi/kiwoun/releases/download/v0.3.22-sliding.23/kiwoun-0.3.22.zip) |
| Development candidate 0.3.26-sliding.27 | Run `npm run package` on this branch to build `dist/kiwoun-0.3.26.zip`. |

Preview 27 keeps Vzkazník search in the menu after **Zrušit filtr** and
keeps the native pager readable. In **Kluby → Témata → Všechny kluby**,
choose **Vytvořit index klubů** to scan the native topic pages. It can
pause and resume. Search within the saved index works locally, and
**Hledat na Okounu** searches on the server when needed. The directory covers
indexed topics and may miss clubs outside them.
[Validation log](docs/validation.md) · [Directory findings](docs/club-directory.md)

A browser extension for reading **classic www.okoun.cz**, with a readable
mobile layout and responsive desktop controls. It keeps page navigation compact
and bundles its styles locally, so it does not wait for GitHub downloads or
image loading.

[Quick start in English and Czech](https://hanenashi.github.io/kiwoun/)

Regular build **[0.2.30](https://github.com/hanenashi/kiwoun/releases/tag/v0.2.30)**.
The reading layout follows Bokounapp's compact toolbar and post-first hierarchy.
Kapybara, Babeta and the old cssokoun theme catalogue are outside its scope.

Version 0.2.30 adds recently visited clubs to the favourites drawer.
Version 0.2.29 opens Okoun sign-in from favourites when the session has expired.
Version 0.2.28 adds one local reading bookmark per club.
Version 0.2.27 adds distinct favourites jumps and restores the reading position on Back.
Version 0.2.26 removes the startup header flash and separates toolbar code.
Version 0.2.25 adds a mobile image viewer with pinch, pan, and double-tap zoom.
Version 0.2.24 simplifies reply reading and restores older avatars.
Version 0.2.23 removes the focus rectangle from the unread-post jump.
Version 0.2.22 uses the compact toolbar on favourites and other compatible
Okoun pages, with a native header fallback in reading settings.
Version 0.2.21 hides linked user appeals and gives full timestamps room.
Version 0.2.20 fixes author wrapping and oversized avatars in native reply quotes.
Version 0.2.19 adds compact timestamps. Tap one date to switch all dates
between relative and exact labels. Use **#** to follow the original post link.
Version 0.2.18 separates favourites into its own bundled script.
Version 0.2.17 hides custom user descriptions in post headers. Version 0.2.16
removes underlines from the favourites drawer list.
Version 0.2.15 restores the drawer when you go Back from a club.
Version 0.2.14 restores the originating post position when closing a thread
and marks unknown unread counts in favourites. Version 0.2.13 fixes favourites
loading in Kiwi. Version 0.2.12 updates the light and dark palettes, keeps
unread posts lighter than the page, and adds
**Klasický Okoun**. The extension also includes the responsive
toolbar and favourites dock, unread counts, reply ancestry with bounded
older-post lookup, and inline reply previews.
Native reply and composer forms, club search, welcome expansion, and readable
code and formulas in dark mode remain available. The
[Okoun Night review](docs/okounnight-review.md) records the adopted native-DOM
constraints. The 0.2.4 candidate was not published.

The standalone Android preview bundles the same reader in GeckoView. See the
[Android build and testing notes](docs/android.md).

## Install on Kiwi

1. Download **[kiwoun-0.2.30.zip](https://github.com/hanenashi/kiwoun/releases/download/v0.2.30/kiwoun-0.2.30.zip)**.
2. In Kiwi open **Extensions** (`chrome://extensions`) and enable **Developer mode**.
3. Choose **+ (from .zip/.crx/.user.js)** and select the ZIP. That label was
   observed on the installed Kiwi 137 build.
4. Disable older Kiwoun copies (0.1.0 and the early 0.2.0 preview), and disable
   the **cssokoun** userscript for Okoun so only one layout runs.
5. Finish or preserve any unsent draft, then open a normal Okoun club URL.
   Keep Kiwi's **Desktop site** off.

## Install on desktop Chrome

1. Download the same ZIP and extract it.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the extracted folder containing
   `manifest.json`.
4. Open a normal Okoun club URL. Keep only one Kiwoun copy enabled.

The reader shares one toolbar and menu across home, club, favourites, and
other pages with the standard Okoun header. Pages that lack the required
header structure keep their native navigation.
**Hledat kluby**, **Hledat v klubu**, **Čtení**, and **Účet a zprávy** each open
a view within the menu. Back or Escape returns one level and restores focus.
The toolbar star opens the favourites drawer. On club pages, the yellow star
in the toolbar menu is Okoun's add/remove favourite action for that club.
On wide desktop windows the drawer docks on the left, and the reading column
centres in the remaining space. The dock stays open when switching clubs until
you close it. On mobile, favourites opens as a popup. When you open a club
from the drawer, browser Back restores the filter, order and list position and
focuses the selected link.
Club pagers remain near the posts.
On wider screens the panels align with their buttons and the homepage toolbar
adds direct club search. Homepage directory sections can sit beside the
discussion list when the native page provides the expected sections.

On club pages, tap the avatar strip under a reply to open its ancestors
inline. Kiwoun shows posts already on the page and follows up to three older
links on opening. Use **Načíst další** for each further batch. Successful
lookups, including avatar URLs, are reused
on the current page. The adjacent parent is marked with a dotted divider.
A card's avatar opens the original post, and the post menu keeps the native
**Vlákno na Okounu** link when Okoun provides one. The narrow-screen pager
shows nearby pages first and keeps other destinations in the page picker.

## Reading and writing

Post text defaults to 18 px with 1.5 line spacing. Images fit the column; wide
code and tables scroll within their own region. Wide KaTeX displays, when supplied
by the site, receive focusable, labelled scroll regions too.

- The favourites control opens a drawer with club links and separate unread
  shortcuts. Opening it loads the club list and refreshes counts from Okoun's
  unread favourites page. A question mark means the count is unknown. Filter by
  club name, with or without Czech accents. Use Okoun's order or Czech alphabetical order, with optional unread
  clubs first in either mode, or sort by unread count from highest to lowest.
  Kiwoun remembers your order and links the full favourites page at the top.
  **Nedávné** shows up to 12 clubs visited in this browser, newest visit first.
  Recent favourites show their native unread shortcuts. Back restores the
  selected list and filter, and opening Recents makes no extra requests to Okoun.
  If the session has expired, opening favourites brings up Okoun sign-in.
  With an unsent post, the drawer offers sign-in in a separate tab.
- Unread posts use a brighter background. Each post has a 28 px avatar, author,
  compact date and **⋮** action menu. Native
  subjects, HTML, images and links use the full column below the headline.
- Swipe across an inline post image to slide between panes. Enable the Kiwoun image viewer in settings to open it with a tap. A linked thumbnail opens the
  viewer when it points directly to an image.
  Pinch to zoom, drag to pan, and double-tap to switch between fit and 100%.
  **↗** opens the original image. **×** or Escape closes the viewer and returns
  to the post. Images linked to ordinary web pages follow their normal links.
- Open the post menu for **Odpovědět**. An active
  inline reply editor stays full width and remains visible when the menu closes.
- In a post's **⋮** menu, choose **Uložit záložku** to save that post.
  Open **Čtení → Pokračovat ve čtení** to return to it. Saving another post
  replaces the club's bookmark. Remove it in **Čtení** or from the saved
  post's menu. Bookmarks stay in this browser, with one per club. An older
  bookmark opens Okoun's direct post context.
- The compose pencil opens Okoun's own composer. Its title, editor, format,
  Send, Preview and installed OPUc controls keep their native behavior.
- If native toggle handlers are still initializing, the pencil opens the existing
  main-composer disclosure locally. Later native close/reopen controls still work;
  no hash jump or automatic submission is needed.
- Navigation, account controls, club information/search and paging are inside
  toolbar overflow. Moderator selection is revealed through an explicit local mode.
- **Čtení** is first in that menu. **Navigace Okounu** contains the native site
  links and global club search; **Účet** holds signed-in account controls. Native
  login fields remain visible in overflow when signed out.
- **Hledat v klubu** opens native club search, focuses the text field and labels
  text/optional-author inputs. Query values survive closing the menu. Global
  club-directory search remains in the native navigation.
- **O klubu** reveals the full welcome text
  even when Okoun saved it as collapsed. Reading or clicking its content does
  not activate the native welcome toggle. Its original form remains reachable
  under **Původní nastavení záhlaví** for an explicit native action.
- Native highlighted posts keep a visible outline. Ignored posts keep their
  native clamp/reveal behavior with a fade matching the current theme.

Open the toolbar's **⋮**, then **Čtení**. The font-size slider previews changes
while you drag. Enter an exact size in the adjacent field, from 12 to 36 px.
**Vždy přeskočit na první nepřečtený příspěvek** is on by default. First means
the oldest unread post. With it off, a favourites club name opens the newest
post and its unread counter still opens the oldest unread. Dated counters
open the matching page directly. Back returns to the same post and screen
offset when that post is present. Explicit permalinks, paging, search, and
native action results retain their own entry behavior.
Under **Vzhled**, choose light, dark, **Podle zařízení** to follow the device,
or **Klasický Okoun** for the classic blue frame, pale blue reading area and
amber submit button. Unread posts are lighter than the reading area in every
appearance. Use **Otevřít původní Okoun v nové kartě** in settings to open the native homepage in a separate tab. Reading preferences are saved in extension-local storage.

### After posting

Classic Okoun can render the club while leaving the address at `/postArticle.do`.
Version 0.2.3 recognizes that native board structure and keeps the compact layout,
result messages and URL in place. It performs no redirect or retry.

Use the native **club-title link** to return to the normal club URL. Refreshing
the form response may prompt the browser to send the post again; it is not the
update/recovery path.

## Updating or disabling

Version 0.2.1 establishes a stable public manifest identity for future ZIP imports,
using Chrome’s [manifest key](https://developer.chrome.com/docs/extensions/reference/manifest/key).
The transition from older keyless copies is a one-time replacement; reading
preferences may need to be selected again. Keep only one Kiwoun copy enabled.

ZIP installs are manual; GitHub releases do not configure Chrome Web Store
updates. Import the newer ZIP through the same extensions screen, verify its
displayed version, and keep only one Kiwoun enabled. Versions 0.2.1 onward keep
the same public identity. Open a normal club URL to load the updated scripts.

Disable Kiwoun and navigate to a normal club URL to return to vanilla. Temporary
live CSS previews last only until navigation and do not install an update.

See the [development roadmap](docs/roadmap.md) for the next navigation slices.

## Current verification

**51 automated checks pass**: 44 browser and manifest checks with the actual
extension loaded in isolated Chromium 145, plus seven JavaScript checks. Coverage
includes native-form POST navigation to `/postArticle.do`, composer/reply draft
retention, form ownership, saved preferences, early rendering, and 320/390/412/1280 px
layouts. It also covers welcome expansion, native Prism styles, ignored and
highlighted posts, keyboard/overflow behavior for wide formulas, and the newer
reader controls.

The delayed-handler regression starts a draft before native toggle binding,
attaches that handler later, then checks close/reopen, the same form node, retained
text and zero submissions. Search tests cover labels, focus, native form ownership,
query retention and narrow widths.

Version 0.2.7 was installed in the actual Pixel/Kiwi 137. Its closed-section menu
fit without scrolling at 269 px high in a 374 px portrait viewport. Native global
search/account nodes were retained, disclosure reopening preserved query text,
and reading settings opened with focus. No account writes occurred. Synthetic
checks also cover anonymous login visibility and the menu at 320 × 640 px.

Version 0.2.6 was installed in Pixel/Kiwi 137 at a 374 px portrait viewport.
Its native search GET found the existing test post; the original composer and
unsent draft were retained, with zero account writes in this pass.

Version 0.2.5 was also installed in the actual Pixel/Kiwi 137 and checked at a 374 px
portrait viewport over authenticated Wireless ADB/CDP. One owner-authorized test
post succeeded at `/postArticle.do`; the compact layout remained intact. Welcome
reading sent no state-change request. Native composer/reply checks and code
readability are detailed in the [validation log](docs/validation.md). Native
KaTeX rendering and real ignored-post state remain outside live coverage.

## Loading behavior

Bundled CSS and `document_start` scripts establish the viewport and saved reading
preferences early. A single toolbar row is reserved while the header is prepared.
Native regions are enhanced after parsing, while images and
other late resources continue loading. No GitHub download, page cloak, blur or
`window.load` wait is required.

## Permissions and data

The only explicit API permission is `storage`. Content scripts run only on HTTPS
`www.okoun.cz` and `okoun.cz`, with the access needed to style those pages. There
is no backend, telemetry, remote code loader, service worker, cookie access, or
gateway dependency in the installed extension. It never posts or changes account
settings automatically. Reading preferences stay in this browser.

## Source map

| File | Purpose |
| --- | --- |
| `manifest.json` | Manifest V3, exact classic hosts, early bundled assets |
| `okounguts.js` | Read-only native DOM dictionary |
| `favorites.js` | Favourites drawer, native list loading and browser Back restoration |
| `image-viewer.js` | Post image viewer and touch gestures |
| `toolbar.js` | Compact header, menus, club tools, and pager |
| `reading-navigation.js` | Favourites entry targets and reading position in browser history |
| `reading-bookmark.js` | Explicit local reading bookmark for each club |
| `recent-clubs.js` | Small local history of visited club names and links |
| `content.js` | Local reading preferences and incremental enhancements |
| `styles.css` | Responsive layout, typography and reader palettes |
| [Okounguts notes](docs/okounguts.md) | Verified selectors, routes and native behavior |
| [Reading design](docs/design.md) | Approved layout and native-behavior constraints |
| [Operations](docs/operations.md) | Gateway, physical-phone and on-the-go QA |
| [Okoun Night review](docs/okounnight-review.md) | Reference tweaks, native hooks and adoption decisions |
| [Validation log](docs/validation.md) | Dated evidence and unverified flows |
| `tests/` | Authored fixtures and isolated browser checks |

## Develop and package

Node.js 18+ runs the test launcher and helper tests. Python 3.10+ packages the
extension with the standard library. Browser tests use Playwright 1.58.0 and its
Chromium build, in a disposable test profile.

```sh
python3 -m venv .venv
.venv/bin/pip install playwright==1.58.0
.venv/bin/playwright install chromium
KIWOUN_TEST_PYTHON=.venv/bin/python npm test
npm run package
```

There are no npm dependencies. In the existing Beechan workspace, `npm test`
can reuse the adjacent gateway's Python installation **only as a test runtime**;
it never opens that service's browser profiles. Screenshots go to `/tmp`.
`npm run package` writes `dist/kiwoun-0.3.26.zip` on the sliding branch, containing only manifest-listed
extension assets. `dist/` and local test environments are ignored by Git.

For desktop development, load this directory unpacked in a Chromium browser.
For live inspection, follow the local gateway's operation rules and the
[agent instructions](AGENTS.md). Keep private HTML, credentials, browser state
and live screenshots out of this repository.
