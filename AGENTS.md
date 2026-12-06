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

## Orchestration

Follow the project-local Codex presets in `.codex/config.toml` and
[docs/orchestration.md](docs/orchestration.md). Use shell commands directly for
routine searches, file reads, metadata inspection, builds, tests, and Git.
Delegate only when independent investigation, bounded implementation, or review
earns the additional coordination cost.

- The primary agent owns scope, integration, verification, live gateway/device
  operations, and Git/release operations. Only the primary may delegate. Keep
  at most two subagent threads open, including completed threads not yet closed.
- Use `kiwoun_explorer` for specific read-only investigations,
  `kiwoun_worker` for bounded edits with exclusive file ownership, and
  `kiwoun_reviewer` when an important diff is stable. Close threads after
  collecting results. Use configured roles without model overrides in delegated
  sessions. The installed model catalog must select V1 to enforce the nesting
  cap; if the configuration cannot be verified, work solo.
- Give subagents narrow handoffs: relevant paths, authorized scope, constraints,
  expected result, and acceptance check. Avoid copying full conversation
  transcripts, duplicating investigation, or spawning agents for simple CSS,
  routine reads, builds, and packaging.
- For genuinely complex engineering (e.g. browser-history/scroll restoration,
  asynchronous request ownership, gesture math, native Gecko/session/security
  boundaries), use a separate primary session with delegation disabled:

  ```sh
  codex --strict-config -m gpt-6.2-astra -c 'model_reasoning_effort="high"' -c agents.enabled=false
  ```

- Subagents must not operate the live gateway, phone, real accounts, or release
  workflow. All existing authorization, privacy, and native-behavior rules
  above apply unchanged to every role. Do not use delegation to bypass them.
- Check the integrated diff and relevant regression tests. Update the relevant
  docs with decisions, results, unverified behavior, and the next step.
  Distinguish isolated fixtures, live previews, installed Kiwi and installed
  Gecko APK checks. Preserve the owner's changes and coordinate with other
  ChatGPT/Codex sessions via Git; do not overwrite a newer branch or dirty
  working tree.
