# Kiwoun inspection and release operations

Read the repository [agent instructions](../AGENTS.md) before live work.
The installed extension is self-contained; the gateway and remote-phone tools
are development aids only.

## Choose the available inspection path

| Path | Available evidence | Boundary |
| --- | --- | --- |
| Local gateway API | Authenticated classic DOM, CSS preview, screenshots | Reuse its running profile owner; keep private output local |
| Pixel with paired Wireless ADB | Physical screenshot, shell, browser CDP when correctly forwarded | Verify device and browser identity before inspection |
| Pixel through Termux SSH and Shizuku/rish | Fresh screen captures and shell operations while away | Screenshot route works; Kiwi DOM/CDP relay remains unavailable |
| Isolated Chromium extension tests | Repeatable layout, preferences, native-handler and POST regressions | Synthetic HTML and disposable profile; no real account write |

On Beechan, read `~/GIT/overture/autocodex.md` and `~/GIT/overture/README.md`.
For Shizuku use Overture's `adbshizuku.md` and `shizukushot.md`; for full ADB use
`teneichan_wireless_adb.md`. Do not assume the current network supports Wireless
ADB because Termux SSH is reachable.

## Gateway ownership and private output

Read the gateway's `AGENTS.md` and `START_HERE_FOR_CODEX.md`, then reuse
`http://127.0.0.1:8765/help` and its guarded API. Do not start a second process
against live browser profiles or switch the service's working browser posture.
Use `profile=classic` for Kiwoun. Prefer `/inspect` with `include_html=false`
and reduce output to structure and geometry.

CSS preview is available through the gateway. Arbitrary preview JavaScript
requires explicit user authorization and the existing opt-in; never silently
enable it. A real post, reply submission, deletion or other account mutation
requires an explicit request even in `nepotrebny_pokus`.

## Check the actual screen

The synthetic fixture originally missed native composer styling. The actual
composer had an orange surface, 50 px avatar, 67 px form gutter, YUI button
wrappers and dynamically inserted controls. Keep those constraints in the
fixture; verify both closed reading and open composing/reply states.

When the user asks to check their current Kiwi tab, foreground the app without
opening a URL. Preserve the current route, focus and draft. Do not refresh a
POST response, submit again, or navigate away just to simplify automation.
Shizuku screenshots can establish visual state while cellular CDP is unavailable.
They do not expose the DOM or prove a server write succeeded.

When Wireless ADB/CDP is available, verify `/json/version` reports
`Android-Package: com.kiwibrowser.browser`. The generic DevTools socket can belong
to another installed Chromium browser. Filter inspection to the requested page;
do not dump open-tab lists, cookies, profiles or private post bodies.

### Verify the native header fallback

1. Open a separate Okoun favourites tab at `/fav/topics`. Check that the
   compact toolbar appears and the native favourites form is still present.
2. In **⋮ → Čtení**, turn off **Kompaktní záhlaví**. Confirm the tab stays on
   the same URL and the preference is saved.
3. Open a fresh Okoun page. Check that the native navigation, search, account
   controls, and **Čtení** are reachable. Use **Čtení** to restore the initial
   preference, then verify it on another fresh page.

Use an ordinary GET page for this check. If the active tab contains a draft or
a form response, leave it in place.

## Preserve native behavior

- Classify board responses by native structure as well as canonical route names.
  `/postArticle.do` can contain the same board while retaining a POST history entry.
- Keep native status/validation messages and the result URL in place. No automatic
  redirect, retry or write is required to improve its appearance.
- Keep `.actions` as a direct post child. Native Reply inserts `.replyForm` and
  an editor there; an open editor must remain full width outside the action menu.
- Preserve input/form owners, original nodes, event handlers and draft values.
- Body classes alone or an action filename alone are insufficient evidence.
  Okounguts currently uses `body.board` with a known composer or article node.
- A live CSS preview affects the current document only. An installed ZIP update
  and a new normal navigation are separate checks.

## Release checklist

1. Check Git state and preserve existing user changes.
2. Bump `manifest.json` and `package.json` together. Retain the public manifest
   `key`; changing it would change the extension identity. Update README links
   and changelog for the release.
3. Run `npm test` and `npm run package`. No live credentials or browser profiles
   are needed by the tests. Check the ZIP contains only manifest-listed assets.
4. Inspect the rendered result, recording viewport and whether evidence came
   from a fixture, live preview or actual installed build.
5. Update the dated validation log with failures, fixes and remaining coverage.
6. Commit/push and publish the matching tag and ZIP when authorized. Compare
   SHA-256 after copying to the Pixel's Downloads folder.

Keep only one Kiwoun copy enabled. The 0.1.0 and early 0.2.0 copies lacked the
stable public identity introduced in 0.2.1; disable them during that transition.
Finish or preserve drafts before navigating to load an updated extension.

All screenshots, traces, UI XML and raw rendered HTML stay outside Git. Remove
temporary phone captures and test forwards after use. Publish only sanitized
structural observations and synthetic fixtures.
