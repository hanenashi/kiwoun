# Kiwoun

A small browser extension for reading **classic www.okoun.cz in Kiwi**, in
portrait orientation. One readable column, quieter page controls, and bundled
styles that do not wait for GitHub downloads or image loading.

This is an early 0.2.2 release. It builds on the useful parts of cssokoun's mobile
theme, with a dedicated native DOM dictionary instead of a remote theme loader.
Kapybara and Babeta are outside its scope.

## Install on Kiwi

1. Download `kiwoun-0.2.2.zip` from this repository's
   [releases](https://github.com/hanenashi/kiwoun/releases).
2. In Kiwi open `chrome://extensions` and enable **Developer mode**.
3. Choose **Load unpacked** / the ZIP import control and select the ZIP. The
   wording depends on the Kiwi build; desktop Chromium expects an extracted
   folder instead.
4. Disable older Kiwoun copies (0.1.0 and the early 0.2.0 preview), and disable
   the **cssokoun** userscript for Okoun so only one layout runs.
5. Open or reload `https://www.okoun.cz/`. Keep Kiwi's **Desktop site** off.

Open the toolbar’s **⋮** menu, then **Čtení**, for reading preferences. Text sizes are 16, 18, 20 and
22 px; appearance can be light, dark, or follow the device. Changes are saved in
extension-local storage. Disable the extension and reload to return to vanilla.

Version 0.2.1 establishes a stable public manifest identity for future ZIP imports,
using Chrome’s [manifest key](https://developer.chrome.com/docs/extensions/reference/manifest/key).
The transition from older keyless copies is a one-time replacement; reading
preferences may need to be selected again. Keep only one Kiwoun copy enabled.

ZIP installs are manual: installing a GitHub package does not set up automatic
Chrome Web Store updates. Check releases for newer builds. The release's
exact browser coverage is recorded in [validation notes](docs/validation.md).

## What changes

- A single column with a consistent 18 px default and comfortable line spacing.
- One compact club toolbar; secondary navigation and controls live in its menu.
- Small 28 px headline avatars, quiet timestamps, and full-width post content.
- Flat posts with subtle separators; post actions live in each headline’s menu.
- Long links wrap; images fit; wide tables and code scroll within the content.
- Native posting, search, paging, account controls and links remain native.
- Small reading preferences, without the old theme catalogue or popup editors.

The extension does not wait for `window.load` or hide/blur the document. CSS is
declared in the manifest; a `document_start` script sets the viewport and applies
saved preferences, then enhances native regions after parsing. Images and other
late resources do not block readable text.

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
| `content.js` | Local reading preferences and incremental enhancements |
| `styles.css` | Portrait layout, typography, light/dark surfaces |
| [Okounguts notes](docs/okounguts.md) | Verified selectors, routes and native behavior |
| [Design scope](docs/design.md) | First-release requirements and evidence boundaries |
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
`npm run package` writes `dist/kiwoun-0.2.2.zip`, containing only manifest-listed
extension assets. `dist/` and local test environments are ignored by Git.

For desktop development, load this directory unpacked in a Chromium browser.
For live inspection, follow the local gateway's operation rules and the
[agent instructions](AGENTS.md). Keep private HTML, credentials, browser state
and live screenshots out of this repository.
