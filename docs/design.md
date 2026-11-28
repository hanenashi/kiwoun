# First release scope

Kiwoun turns classic Okoun into a comfortable portrait reading surface in Kiwi.
The priority is a stable single column, consistent readable type, and accessible
navigation. Landscape-specific layouts and the old cssokoun theme catalogue are
outside the first release.

## Architecture

- `manifest.json` declares bundled CSS and early content scripts for classic Okoun.
- `okounguts.js` is a read-only native DOM dictionary shared by enhancements.
- `content.js` owns preferences and incremental presentation enhancements.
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
