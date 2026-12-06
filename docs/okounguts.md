# Okounguts: classic Okoun DOM field notes

Kiwoun targets the classic frontend at `https://www.okoun.cz/`. These notes and
`okounguts.js` describe the native site before Kiwoun's presentation changes.
They are a verified snapshot, not a promise that upstream markup never changes.

## Contract

The extension loads `okounguts.js` before the reader modules in the same
isolated world. The frozen `globalThis.Okounguts` object exposes:

- `selectors`: the shared native selector dictionary.
- `route(location?)`: `{ type, boardId, unreadOnly }` (no query-value dump).
- `pageParts(scope?)`: DOM nodes for major regions and lists of posts/pagers.
- `allPosts(scope?)`, `unreadPosts(scope?)`.
- `postParts(post)`: element, numeric ID string, unread state, avatar, meta,
  author, date, body, title, actions, reply, parent link, highlighted/ignored
  flags, and ignored-body node.
- `boardToolsParts(scope?)`: welcome, native welcome toggle form, local search
  form and words/authors fields; no values or account mutations.
- `favoritesParts(scope?)`: native favourites form, `h3` groups and qualifying
  row parts. Accepts the form itself as its scope as well as a document.
- `favoriteParts(row)`: original row, board/unread links, date, description and
  checkbox nodes, or null for an unrelated item. Does not parse text/counts.
- `composerParts(scope?)`: native form, body, title, format, submit, preview,
  section, toggle, disclosure and structural `ready` flag. Does not read field values.
- `loginParts(scope?)`: login form and field references only; never field values.
- `messagesParts(scope?)`: message containers, private composer, search and mark
  form references; private messages remain separate from board posts.
- `searchParts(scope?)`: search result containers and their board links.
- `inspect(scope?)`: structural presence/counts only, suitable for diagnostics.

The helper only reads DOM structure. It does not click, submit, read passwords,
collect form values, fetch content, or change account state. Element-returning
helpers stay within the content script; do not serialize nodes or private text
into reports. The global belongs to the extension's isolated world, so the
normal page console cannot necessarily see it without selecting that world.

The helper API is version 0.2.1, independently of the extension release version.

## Composer disclosure and search, 0.2.6

The main composer sits inside `.expbutton` whose direct parent has native `.col`
or `.exp` presentation state, verified in the Pixel audit. `composerParts()`
returns that parent only when it matches these known states. Its native toggle
is the section's `.hd a` or `.hd button`. An early pencil tap first tries that
toggle; if the editor remains hidden and the disclosure is still `.col`, Kiwoun
switches it locally to `.exp`. This is specific to the main composer; it never
activates the welcome-state form or publishes native account-state events.

The original form remains in place. A synthetic delayed-binding check verifies
that subsequent native close/reopen retains the form and draft. Normal installed
Kiwi opening is live verified; an artificially delayed native initialization on
the phone is not claimed.

Club search is moved intact into `#kiwoun-board-search`, separately from
`#kiwoun-board-tools`. Dictionary selectors describe the native layout; after
enhancement callers can scope the original fields to the new disclosure using
the existing `boardSearchWords` / `boardSearchAuthors` hooks. Live GET submission
was verified at `/boards/nepotrebny_pokus` without account writes.

## Okoun Night inventory additions

The owner-provided Okoun Night 0.5.0 archive was statically reviewed on
2026-11-29. See [review and adoption decisions](okounnight-review.md).
This is additional reference evidence, not a new live DOM audit.

| Hook | Evidence / confidence |
| --- | --- |
| Welcome-local `form.expcol` | Corroborates the earlier live `.welcome.expcol.col` inventory. Native activation can persist state; returning the node does not activate it. |
| Welcome `.elipsisWrapper` | Pixel audit found an empty sibling of `.content`, not its parent. 0.2.5 guards the content independently and uses local `.exp` presentation; no native state request is sent. |
| `.main .col > .search > form`, inputs `searchedStrings`, `searchedUsers` | Already live verified; now exposed through `boardToolsParts()`. |
| Favourite rows `div.item`, `a.name[href^='/boards/']`, `b a[href^='/boards/']`, `.date`, `.descr`, checkbox | Detailed row hooks from the reference; known form/action and h3/item grouping were previously live verified. New row details remain reference-only. |
| Post `.hilited`, `.ignored`, `.ignored-body` | Native hash highlighting verified on Pixel; ignored-state CSS and reveal handler read from native sources, with synthetic behavior checks. No real ignore preference was changed. |
| Direct post child `.title` | Verified as a direct `div.title` on Pixel, including the authorized test post. Excludes unrelated titles nested in body HTML. |
| Native inline reply quote | Live Kiwi verified `div.item[id^="article-"] > .content > .confirm.reply > .item` with direct `.ico.user`, `.meta > .user` and `.content`. Its legacy desktop gutter can constrain the author even when no date is present. |

Only native forms/rows are returned; the archive's custom drawer and generated
controls are not native selectors. No background fetching or source importing
is part of Okounguts.

## Verified surfaces, 2026-11-29

Inspected through the existing localhost gateway and its classic authenticated
profile. Classic login succeeded. Home, test board, favorites, and a board with
pagination each returned HTTP 200 with no detected Cloudflare challenge. No test
post was required. No captured private HTML or screenshot belongs in this repo.

| Native region | Verified selector / structure | Notes |
| --- | --- | --- |
| Header | `.head` | Contains `.nav` and `.user`. |
| Brand | `.head h1 a` | Keep native home link. |
| Main navigation | `.head .nav`, `.head .menu` | Menu includes native search form. |
| Board search | `.head .menu form.search input[name='keyword']` | Native form action `/searchBoards.do`. |
| Account | `.head .user` | Contains image, name, profile link, and `#logout-form`. |
| Outer content | `#hasad-sb > .main` | Legacy wrappers include ad containers. |
| Inner content | `.main .main` | Board inner column has `.yui-u.yui-ge.first.main`; favorites inner column is `.main`. |
| Board title | `body.board .main h2` | Heading contains native board link. |
| Board context | `.main .ctx` | Administrators and supporting board information. |
| Board settings | `body.board .main .settings` | Availability depends on account/board. |
| Welcome | `body.board .welcome` | `.welcome.expcol.col` observed; contains `form.expcol.ico`. Pixel recheck found `.elipsisWrapper` and `.content` as siblings; do not assume wrapper ancestry. |
| Posts | `div.item[id^='article-']` | Scope by ID prefix; generic `.item` also means board rows and other objects. |
| Unread posts | `div.item.new[id^='article-']` | Verified on a longer board; `.o-first` is separate and does not mean unread. |
| Avatar | `.ico.user` within a post | Contains an `.ico-wrapper`, link, and image. |
| Metadata | `.meta` within a post | Author `span.user`, optional description, date/permalink. The live Kiwi header also includes linked user appeals as direct `a.hpdescr` siblings of `span.descr`. |
| Author | `.meta span.user` within a post | Return the node, not an invented account identifier. |
| Permalink/date | `.meta a.date.link` within a post | Inside `.permalink`. Preserve original URL and hash. |
| Content | `.content` within a post | `.content.yui-base` observed. Arbitrary user HTML can be nested here. |
| Actions | `.actions` within a post | Reply is `a.reply`; moderator/delete controls may also exist. |
| Main composer | `#article-form-main` | Inside `.expbutton > .content.post`; heading is `.expbutton > .hd`. |
| Body | `#article-form-main textarea[name='body']` | `#post-body` observed. |
| Format | `select[name='bodyType']` inside composer | Native text/HTML/wiki/Markdown choices; preserve options and selection. |
| Composer title | `input[name='title']` inside composer | Optional title. |
| Submit | `button[type='submit']:not([name='previewFlag'])` inside composer | This is a real post action. |
| Preview | `button[name='previewFlag']` inside composer | Preserve native preview behavior. |
| Pager | `.pager` | Two instances on longer board; children are multiple `ul.nav` lists. Absent on short test board. |
| Favorite form | `body.myboards form[action='/markFavouriteBoards.do']` | Contains native controls and groups of `h3` plus `div.item`; do not auto-submit. |
| Board link | `a[href^='/boards/']` | Shared discovery hook; qualify by region when changing layout. |

`postParent` (a linked `a.prev` inside the direct post actions) follows the
classic styling contract. Kiwoun resolves `#article-…` references against
loaded posts on the same board and keeps the original link available. This
behavior is fixture tested. An installed Kiwi test with native replies is pending.
Reply composers, anonymous login behavior, moderator submission, profile pages,
and alternate board view modes require further live verification before claiming
complete coverage. The additional read-only search/messages observations below
verify structure, not their mutation flows.

## Routes

Classic Okoun now uses some route names also seen in Kapybara. Route spelling
alone does not identify the frontend; the hostname and native markup matter.

| Purpose | Current native target |
| --- | --- |
| Home | `/` |
| Board | `/boards/<board-id>` |
| Favorites | `/fav/topics` |
| Unread favorites | `/fav/topics?unread` |
| My clubs | `/my/boards/topics` |
| Messages | `/messages` |
| Present users | `/active-users` |
| Create board | `/create-board` |

The legacy `/favourites.jsp?new=1` redirected to `/fav/topics?unread` while
retaining classic `.myboards.boardlist` markup. Do not hardcode a legacy-only
favorites link. `route()` accepts both forms. Search and topic legacy route
recognition are conservative helpers pending broader live auditing.

On both favourites lists, live unread counters can use
`/boards/<board-id>?f=YYYYMMDD-HHmmss` or share the plain club URL. Okoun's
`f` date cursor is inclusive and can load the historical page directly.
The page can remove the query from the visible URL, so Kiwoun carries the
intent in the fragment and retains the cursor in browser history. Native
permalinks and old parent-reply links use `?contextId=<id>#article-<id>` for
direct post context.

## Shared site header, 0.2.22

On 2026-12-02, the live Kiwi tab at `/fav/topics` had
`body.myboards.boardlist`, a native `.head` with a logo link at `h1 a`,
and the usual navigation and account controls. Its favourites form
(`form[action='/markFavouriteBoards.do']`) was outside the header. The
installed 0.2.22 extension mounted the compact toolbar while preserving
that form. The current and legacy favourites URLs also have fixture coverage.

The existing `header`, `logo`, `menu`, and `user` selectors cover these
nodes. Kiwoun uses the native heading and menu to decide whether to mount
the compact toolbar. A route can keep its existing classification and still
receive the toolbar when it has the shared structure. A non-board page
without the logo or menu keeps its native navigation. The saved header
preference belongs to the reader. Okounguts only describes the native DOM.

## Native behavior to preserve

1. Keep original nodes, event handlers, form nesting, actions, and hidden inputs.
   Creating a form inside another form can break native submissions.
2. Never call `form.submit()` or automatically activate account controls to
   organize the UI. Welcome collapse forms can persist a board read/preference
   state, favorite forms change account data, and logout forms end the session.
3. Keep all composer controls and post actions reachable. A cleaner screen can
   use local disclosures without deleting the underlying controls.
4. Keep direct anchors and native paging. Back/forward, fragments, history, and
   normal opening in another tab should continue to work.
5. Detect native regions as they appear; no `window.load` wait is needed for
   the bundled CSS. Third-party image loading must not block readable text.
6. Shared YUI classes such as `.yui-u`, `.content`, `.user`, and `.item` occur
   in many contexts. Scope post styles to the verified post container.
7. Early CSS should not hide the entire page. Missing optional structures should
   leave the readable native page functioning, with no blocking cloak.

## Continuing the inventory

Use gateway `/inspect` with `profile=classic`, a guarded target, and
`include_html=false` for normal structural checks. Even element excerpts may
contain private data: reduce results to tags, class names, counts, and geometry
before sharing. If local HTML analysis is necessary, keep it in memory or
outside Git and emit only structural summaries. Do not launch another browser
against the live gateway profiles.

Use synthetic, clearly fictional fixtures for reusable layout regressions.
Physical Kiwi tests are still required for address-bar resizing, Android text
scaling, software keyboard behavior, and installation compatibility.

## Additional read-only surfaces

On 2026-11-29 the same classic gateway returned HTTP 200 for `/messages` and
`/searchBoards.do?keyword=nepotrebny`. Only tags, field names, classes, actions,
and counts were retained; no message text or private fields were recorded.

- Search results use `body.search.boardlist`, an inner `.main`, and result
  `div.item` nodes. The native result-selection form still posts to
  `/markFavouriteBoards.do`; checkboxes must retain their association with it.
- Private messages use `body.msgbox.room` and `div.item[id^='message-']`.
  Incoming/outgoing classes `.from` / `.to` occur alongside `.old`.
  These are **not** board posts; helpers deliberately exclude them from
  `allPosts()` and `unreadPosts()`.
- Message composition is `form[name='privateMessageForm']` posting to
  `/postMessage.do`, with `input[name='rcpt']`, `input[name='title']`, and
  `textarea[name='body']`. Search is `form[action='/msgbox.do']`; marking is
  `form[name='markMessagesForm']` posting to `/markMessages.do`.
- The classic gateway reconfirmed HTTP 200 for `/messages` on 2026-12-06.
  The composer sits in `.expbutton` and has a native `.hd a.expcol` disclosure.
  Message children include `.meta`, `.content` and `.actions`. Search uses GET.
  Kiwoun's envelope follows the native link in the top-level tab and uses
  a native header `.new` marker for a positive unread indication when present.
  It does not infer a count from message bodies or query for a badge.
- A second structural inspection for Preview 25 confirmed `.icowrp .ico.user`,
  `.meta > .user`, `.meta > .date` and `.meta > .delete`. The subject and body
  are separate direct children. The mark form has a direct YUI `.delete`
  submit control. Search uses `searchedStrings` and `searchedUsers`. The native
  disclosure wraps the composer in `.col` or `.exp`. Keep the original actions
  under the message and the selection controls in their existing form.
- Anonymous direct HTTP access returned HTTP 403. No account was logged out to
  manufacture an anonymous state. Login hooks (`form.login`, inputs `login` and
  `password`, `button.submit`) come from the gateway's current authentication
  implementation and are not claimed as freshly verified anonymous rendering.
- Board-local search is `.main .col > .search > form`, with fields
  `searchedStrings` and `searchedUsers`; this differs from global header search.
- Board moderator marking uses `form[name='markArticlesForm']` with action
  `/markArticles.do`. Its direct `.yui-button.delete` children contain top and
  bottom submit buttons. Individual post checkboxes live in `.meta > span.delete`
  deeper in that same form. Generic `.delete` matches both; collapse only the
  intended submit wrapper and preserve its form ancestor.

`tests/test_okounguts.js` checks route recognition, scoped post identification,
board/message composer separation, and that diagnostics never read credentials
or private content. Browser fixture tests exercise actual DOM selector behavior.

## Board responses at action URLs

On 2026-11-29 a Shizuku screenshot showed a complete native club remaining at
`/postArticle.do` after the owner posted. Route recognition now falls back to
`body.board` plus the known main composer or article selector. The classification
keeps the response and any native messages in place. It does not assume every
`.do` path is a board, redirect, or retry a write. `boardId` can remain null on
these responses; native title/navigation links are reused by the toolbar.

The structure is based on the earlier live classic DOM inventory and is checked
through an isolated native-form POST regression. The current cellular screenshot
route could not inspect that phone response’s DOM directly.
