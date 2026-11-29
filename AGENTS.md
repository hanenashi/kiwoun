# Working on Kiwoun

Read README.md and docs/okounguts.md before changing selectors or behavior.
Use docs/operations.md for live inspection and release steps.

Kiwoun enhances classic Okoun in Kiwi, with portrait reading as the priority.
Bundle all executable code and CSS. Keep manifest CSS early and avoid remote
loaders, eval, page cloaks, polling, and waiting for window.load.

Use okounguts.js as the shared native DOM dictionary. Keep that module read-only.
Preserve native links, forms, event handlers, post identifiers, and unread markers.
Keep secondary information accessible when collapsing it. Never submit a form or
change account state automatically.

Preserve native action responses such as /postArticle.do in place. Recognize their
board structure without redirecting, reloading or resubmitting them. Keep native
status messages. Preserve the direct post parent of .actions: native inline Reply
depends on it, and an active editor must remain visible when its menu closes.

For live inspection reuse the existing localhost okoun-gateway service. Read its
AGENTS.md and START_HERE_FOR_CODEX.md first. Do not launch another browser against
its profiles, change its browser posture, or expose the service beyond localhost.
Real posts require explicit user authorization even on nepotrebny_pokus.

Never commit credentials, cookies, browser profiles, private rendered HTML,
screenshots, or copied private posts. Fixtures must be synthetic. Keep screenshots
and raw inspection evidence outside the repository. Documentation should describe
structure and behavior, not account contents.

Run npm test and npm run package for release changes. Distinguish fixture tests,
live CSS/DOM previews, and an actually installed Kiwi extension in reports.
