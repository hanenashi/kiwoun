# Reading design

Kiwoun turns classic Okoun into a comfortable portrait reading surface in Kiwi.
The priority is a stable single column, consistent readable type, and accessible
navigation. Landscape-specific layouts and the old cssokoun theme catalogue are
outside the first release.

## Accepted 0.2 layout

The owner approved the Bokounapp reading hierarchy with small headline avatars:
one compact club toolbar, then post headlines and full-width native content.

Version 0.2.5 preserves native post highlighting and ignored-content disclosure.
Native code, gutters and labels follow the reader palette. Club welcome text is
expanded locally inside the existing board-tools disclosure, with original state
controls in a separate fold; opening the reading UI never persists welcome state.

Version 0.2.6 separates **Hledat v klubu** from **O klubu** in toolbar overflow.
Search fields have visible labels and retain their native form/values. The pencil
opens the original main composer even before native toggle handlers are ready,
using only its existing local disclosure state; subsequent native toggles work.

Version 0.2.7 puts **Čtení** first in toolbar overflow, followed by club search,
club information and available paging. Native site navigation and signed-in
account information are collapsed under **Navigace Okounu** and **Účet**, with
their original links/forms retained. Signed-out login controls remain visible
inside overflow. The closed-section menu should fit a short portrait screen
without scrolling; expanded sections may scroll within the menu panel.

```text
Club name                         ☆  ✎  ⋮
────────────────────────────────────────
[avatar] Author                 12:34  ⋮
Optional native post subject

Post text and images use the full width.
────────────────────────────────────────
```

Use Bokounapp's existing visual system as the reference: warm neutral light
surface, restrained accent, quiet secondary text, flat sections and a single
toolbar. Kiwoun retains the native HTML content and native operation handlers.

- Toolbar: approximately 48 px at normal text size, with named accessible actions.
- Post avatar: 28 by 28 px, in the headline, without a sidebar beside the body.
- Author: roughly 15 px and semibold; timestamp: roughly 13 px and muted.
- Body: 18 px default, 1.5 line height, stable font and consistent 12–16 px gutters.
- Posts: flat continuous surface with subtle separators; no repeated card frames.
- Post operations: a visible headline overflow control reveals native actions.
- Board/account/search/settings: accessible through toolbar overflow.
- Moderator selection controls: revealed through an explicit local mode, keeping
  their native form ownership intact.

At narrow widths, the title can ellipsize while remaining available in full.
The menu, compose and post controls keep usable touch targets. At larger text
scales, content may grow rather than clip controls or overflow the document.

## Site header and fallback

The compact toolbar defaults to on. Home, club, favourites, and other
pages with the standard Okoun header use the common layout. Club-specific
controls belong to club pages, and the homepage may rearrange its directory.
Pages without the required header structure keep their native navigation.

Turn off **Kompaktní záhlaví** in **Čtení** to keep the native navigation and
account controls in place on the next page open. The reader layout and
preferences still apply. **Čtení** remains reachable from the native header.
Saving the setting leaves the current header, draft, and native form-response
URL in place.

## Architecture

- `manifest.json` declares bundled CSS and early content scripts for classic Okoun.
- `okounguts.js` is a read-only native DOM dictionary shared by enhancements.
- `favorites.js` owns the favourites drawer, native list loading, and Back restoration.
- `content.js` owns preferences and incremental presentation enhancements.
- `reading-navigation.js` selects the entry post and stores a tab-history anchor
  for each club page. It uses Okoun's own dated unread links for historical pages.
- `styles.css` supplies the reading layout and the small settings surface.

No gateway is needed by the installed extension. The developer's local gateway
is only an inspection tool. Native Okoun owns authentication, navigation, unread
tracking, composing, and posting.

## Reading requirements

- The document fits narrow portrait widths; long links and text wrap.
- Images and embeds fit their container. Wide code and tables scroll locally.
- Text has a consistent baseline and comfortable line spacing.
- Essential native navigation and post actions remain reachable without hover.
- Secondary board information can collapse without removing native elements.
- Typography and appearance preferences persist across page navigation.
- Base styles load without a GitHub round-trip or a hidden/blurred page.

## Evidence policy

Map observed native selectors in docs/okounguts.md, with verification dates and
uncertainties. Tests use authored fixtures and disposable browser profiles.
Keep private live HTML and screenshots outside Git. A phone preview of injected
assets proves rendering behavior, but does not alone prove extension installation
or storage behavior on Kiwi; report those separately.
