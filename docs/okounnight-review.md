# Okoun Night reference review

Reviewed 2026-11-29 from the owner's Pixel Download/okounnight.zip. The manifest
identifies **Okoun Night 0.5.0**, a Manifest V3 extension for classic Okoun.
Archive SHA-256:
`558418e36b010f5c6db73d37a23087b4237a3b9d73129d2fced83de3f5395455`.

The eight files are `manifest.json`, `early.js`, `welcome.js`, `favs.js`,
`responsive.css`, `tweaks.css`, `dark.css`, and `design.css`. Source inspection
only: the extension was not installed or executed. The archive contains no
license file or manifest author. No archive, source, or assets were copied into
Kiwoun; the additions below independently describe native DOM structure.

## Useful ideas

| Area | Reference behavior | Kiwoun decision |
| --- | --- | --- |
| Early rendering | CSS and preference bootstrap at document_start; synchronous validated theme/design cache in page localStorage, extension storage as authority | Already bundle early CSS. Consider a preference bootstrap separately: current extension storage is asynchronous; a site-readable, per-origin cache changes the storage contract. No page cloak needed. |
| Welcome | Local disclosure; native welcome form hidden; expansion intercepts non-link clicks because native toggle can persist state | Add native toggle-form hook. Before changing UI, verify expanded content is not still clipped by native `.col`/ellipsis rules. Preserve links and keep local presentation separate from account state. |
| Board search | Small search disclosure, focus on opening, Escape/outside closing | Add a helper for the already verified local search form and its words/authors fields. These differ from global club search. |
| Favourites | Drawer of unread clubs fetched from `/fav/topics?unread`; 60-second cache with cross-tab coordination; sorting/grouping and local visited flags | Add read-only row helpers. A drawer could improve switching clubs, but background requests and cached club metadata deserve a separate feature decision. Keep club and unread links distinct. |
| Post states | Separate unread, highlighted, and ignored styling; ignored-body fade | Add highlighted/ignored flags and ignored-body hook. Their visual behavior still needs live coverage; do not expand ignored content automatically. |
| Post subject | Explicit `.title` handling alongside body | Add direct-child title hook, avoiding arbitrary `.title` elements inside user HTML. Native title markup needs live confirmation. |
| Wide content | Scroll code, tables, and KaTeX displays within the content region | Code/tables already handled. Add math overflow to a future portrait regression fixture before adopting CSS. |
| Legacy forms | Reset YUI button wrappers and composer gutters; explicitly prevent floating form shrinkage | Existing Kiwoun fixes cover these. Keep native form ownership and the direct post parent of `.actions`. |
| Dark appearance | Dedicated palettes, ignored-content gradient, darker forms and message states | Use state coverage as a checklist. Avoid broad `.content`/`.item` overrides that also affect nested user HTML, and avoid dimming posted images. |

Its mobile design also uses 28 px avatars and full-width body text, consistent
with Kiwoun's direction. Its denser metadata, exposed actions, floating theme
buttons and side tab are optional design choices; they are not adopted here.
The responsive stylesheet's global horizontal clipping can hide defects, so
Kiwoun continues checking actual document width instead.

## Applied to Okounguts 0.2.0

- `boardToolsParts()` returns the welcome/native toggle form and local search
  form/field references. It never clicks or reads field values.
- `favoritesParts()` scopes groups and qualifying rows to the known native
  favourites form. `favoriteParts()` exposes original board/unread/date/
  description/selection nodes, without parsing counts or caching private text.
- `postParts()` also exposes `title`, `highlighted`, `ignored`, and `ignoredBody`.

Reference-only hooks are clearly distinguished in the [field notes](okounguts.md).
Synthetic Chromium checks exercise real selectors, unrelated-item exclusion,
distinct unread destinations, absent regions, read-only fields and unchanged DOM.
They establish helper behavior, not fresh live verification of these states.

No Kiwoun UI, requests, storage permissions, or installed phone extension changed
in this review. The extension release remains 0.2.3; helper additions are in
unreleased source. A sensible next visual pass is welcome expansion and wide math,
followed by post-state coverage; the favourites drawer can follow separately.

## Subsequent 0.2.4 candidate

The next source pass implements local full welcome expansion and wide formula
scroll regions, tested with synthetic fixtures only. Native welcome state controls
remain available behind a separate disclosure; the original form is never
automatically submitted. The earlier review's statement about unchanged UI applies
to that review commit, not this candidate. Live testing is deferred by request;
the favourites drawer, post-state restyling and synchronous preference cache
remain outside this pass.

## Subsequent 0.2.5 live pass

The owner later authorized phone testing and a test post. The installed-build
audit corrected the welcome sibling structure and native `.col` image/paragraph
rules, Prism dark-code contrast, and the inline reply `div.form` gutter. Native
highlighting is now preserved; ignored fades follow the reader palette without
automatic expansion. See the [validation log](validation.md) for actual phone
results and the remaining native KaTeX/ignored-state coverage boundary. The
favourites drawer and synchronous preference cache remain deferred.
