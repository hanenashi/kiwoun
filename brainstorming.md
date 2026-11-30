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
