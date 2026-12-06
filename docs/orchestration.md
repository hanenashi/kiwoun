# Kiwoun agent orchestration

## 2026-12-06 — Adopt the TRACERR pattern

This setup adapts the working configuration in
[TRACERR](https://github.com/hanenashi/tracerr/blob/main/AGENTS.md),
including its [project presets](https://github.com/hanenashi/tracerr/tree/main/.codex)
and [development notes](https://github.com/hanenashi/tracerr/blob/main/development.md).
The objective is economical, focused collaboration, not maximum agent usage.
Kiwoun remains a shared classic Okoun browser extension with an Android GeckoView
wrapper, not a multi-agent application.

| Role | Model / reasoning | Ownership |
| --- | --- | --- |
| Primary | GPT-5.6 Luna / low | Scope, direct work, delegation, integration, tests, Git, live QA |
| kiwoun_explorer | GPT-5.6 Luna / low | Targeted read-only investigation |
| kiwoun_worker | GPT-5.6 Luna / low | Exclusive bounded file edits and isolated checks |
| kiwoun_reviewer | GPT-5.6 Luna / low | Independent stable-diff review |
| Complex solo primary | GPT-6.2 Astra / high | Difficult engineering, agents disabled |

The repository-local config uses the same V1 settings and model IDs as TRACERR:
at most two open subagents per primary session, max depth 1, no nested
delegation. Only the primary owns Git operations. These are per-session caps,
not a global limit shared across independently opened Codex sessions.
Read-only behavior and exclusive file ownership are instruction-level
constraints, not separate sandbox permissions.

## Launch and validation

Launch Codex in the trusted Kiwoun root (or use `codex -C /path/to/kiwoun`):

```sh
codex --strict-config
```

For difficult work that benefits from more reasoning, end or hand off the
normal session and use a separate solo session:

```sh
codex --strict-config -m gpt-6.2-astra -c 'model_reasoning_effort="high"' -c agents.enabled=false
```

TRACERR's development notes report that Codex CLI 0.174.0 with its installed
model catalog selected V1 for GPT-5.6 Luna; the GPT-6 models inspected selected
V2 even with the feature flag off. V1 enforced the two-open-thread cap and
one delegation level in a loopback mock API test. That is TRACERR evidence,
not a fresh Kiwoun runtime test. Model catalog and CLI behavior may change.

Kiwoun's configuration was copied/adapted in GitHub. Before relying on it,
the local primary should check the installed CLI version, trusted project
config discovery and the actual model/role selection. Revalidate the third
thread rejection and nested-spawn rejection with a controlled test (mock API
where practical), plus the solo override. If the V1 limits are not verified,
use solo sessions rather than assuming the flags enforce them. Recheck after
CLI, catalog, or model changes. No live model execution or local CLI validation
was performed by this GitHub documentation/configuration change.

## When to delegate

Routine CSS fixes, version bumps, grep, file reads, ordinary builds, tests
and packaging are direct primary work. Prefer a narrow handoff, not a full
transcript, for each justified delegation. For example:

- Explorer: investigate a specific native selector, a browser compatibility
  failure, or the relationship between a reading anchor and native history.
- Worker: implement a defined fix in one module (e.g. image-viewer.js or
  recent-clubs.js), with exclusive ownership of that file and any assigned
  synthetic regression fixture.
- Reviewer: inspect a stable, integrated navigation, form, request or
  security-sensitive diff against explicit acceptance criteria.

Close each subagent when its report is collected. Avoid parallel edits to
shared files such as content.js, styles.css, manifest.json and test_extension.py.
The primary handles integration and shared interface/load-order changes.
Do not schedule a reviewer on an unstable diff or make a second agent repeat
a straightforward investigation.

A typical handoff contains objective, relevant paths, authorized file scope,
native-behavior constraints, exact acceptance criteria, and the relevant
isolated check. A report should contain changed files, findings with line
evidence, commands/results, uncertainties, and any token/coordination cost
reported by the runtime. No private post bodies, cookies, passwords, or live
screenshots belong in handoffs or Git.

## Kiwoun-specific boundaries

Use [AGENTS.md](../AGENTS.md), [operations.md](operations.md),
[okounguts.md](okounguts.md), [design.md](design.md) and
[roadmap.md](roadmap.md). Ideas in [brainstorming.md](../brainstorming.md)
and [ideas.md](../ideas.md) are proposals, not authorization to implement
all of them.

- Primary alone handles live gateway/phone operations under existing rules.
  Real posting, account mutations, publishing, and other privileged actions
  retain their existing explicit authorization requirements.
- Workers and reviewers use isolated synthetic fixtures, not authenticated
  profiles; no concurrent access to the gateway's owned profiles or ADB.
- Preserve native links, form nodes, direct reply form ownership, POST
  responses, drafts, server unread semantics, and read-only Okounguts.
  No polling, new background requests or account/session changes as a side
  effect of orchestration.
- Shared extension assets are listed in manifest.json and consumed by the
  Android build. A delegated module change must remain compatible with both
  hosts. No new dependencies or permissions merely for agent tooling.
- Primary runs relevant checks and, for release changes, npm test and
  npm run package. If Android changes, use the build/lint commands from
  [android.md](android.md) and verify shared assets. On Windows use the
  documented Python launcher/workaround as needed; this setup does not
  alter packaging commands.
- Record evidence in [validation.md](validation.md), Android-specific notes
  in [android.md](android.md), implementation progress in
  [roadmap.md](roadmap.md) or the appropriate design document, and actual
  orchestration findings here when they matter. Keep logs short; record
  why delegation was useful, results, unresolved issues and next step, rather
  than full agent transcripts.

## Human, ChatGPT, Codex CLI and Codex app

The owner remains the decision-maker. ChatGPT brainstorming and repository
review, Codex CLI implementation on Beechan, and Codex app sessions are
separate collaborators. They share Git and project docs, not an automatically
synchronized agent session. Refresh the branch and inspect local changes
before work. Assign one active writer per overlapping scope; use separate
branches/worktrees for genuinely parallel work and reconcile explicitly.
Never reset or force-push over another collaborator's work. Let the primary
integrate and report actual tests and remaining blockers.

Keep the workflow lightweight: one normal primary, at most two useful
subagents, and solo high-reasoning work only when justified.
