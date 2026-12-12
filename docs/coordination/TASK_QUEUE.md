# Task queue
OBS-000 verified. OBS-002.1 and OBS-002.1.1 integrated experimentally. OBS-002.2.1 AUTHORIZED by owner; remaining slices PROPOSED. No live calls.
## OBS-001 — Phase 3.9.2 Cross-platform Stability
Lead Codex; independent review ChatGPT, Gemini if available. Proposed branch fix/phase-3.9.2. Reconcile public snapshot with local validated baseline; inspect Linux audit hypotheses. Reproduce stream cancellation/timeout race with offline fixtures; ensure idempotent close, backpressure and listener cleanup. Verify default loopback pairing, explicit hosted mode only if needed, platform-specific DPAPI tests and real local vault tests, preference race. Keep security and existing assertions. Report Windows/Linux checks, skipped checks and exact counts; no live calls. Do not undertake large database refactor.
## OBS-002 — Phase 3.10 Tavern Experience Redesign
Lead Gemini for optional isolated prototype; Codex for integration; ChatGPT review. Proposed branch design/phase-3.10. Start after owner authorization; prototype can be independent of stability code, integrate only after reconciliation. Prioritize shell, quick configuration, composer and message actions. Include safe Markdown, smart scroll and new conversation flow as capacity allows; scene reports/search/themes later slices. No world state persistence, regex/lore activation or gateway redesign. Preserve routes, session drafts, immutable configuration revisions, localization and mobile. Real screenshots and offline regression required.

## OBS-000 — Coordination inbound sync check
REVIEWED (read-only challenge matched in owner-relayed response). Gemini reads the mirrored inbox challenge and reports exact challenge text and visible baseline/limitations to owner. No code edits, no generation requests, no push required. OBS-001 remains deferred for Codex; OBS-002.1 is now explicitly authorized; subsequent slices remain proposed. Proposed first slice: application shell only (Tavern/Studio, chat-first, existing routes and retrievable panels). No backend changes.

## OBS-002.1 — Application Shell
MERGED experimentally at 3bb1f10e6176f19d5b6e5e76ce61e05c62d604ec. Original Gemini prototype reviewed with follow-up OBS-002.1.1. Follow [task specification](tasks/OBS-002.1.md). Owner may sync approved experimental checkpoints without force push. No official code publication or integration. Stop after this slice and submit evidence. OBS-001 and Codex Cloud remain deferred.

## OBS-002.1.1 — Application Shell Regression & Polish
MERGED experimentally at 3bb1f10e6176f19d5b6e5e76ce61e05c62d604ec via experimental PR #1. Reviewed head ccb45645b20d708324c40a28c78b7ea079a67adc. OpenCode reports 24 Playwright passes, 1 skip, zero failures; Vitest 257 passed, 2 failed, 2 skipped, 3 unhandled errors. No runtime changes in corrective slice. Private consolidation and stability gate remain pending. See [specification](tasks/OBS-002.1.1.md).

## OBS-002.2.1 — Quick Connection & Model Selection
AUTHORIZED by owner, 2026-12-11 (local date). Gemini only; experimental main only, owner-assisted sync. Read [specification](tasks/OBS-002.2.1.md). Other quick configuration slices (OBS-002.2.2 generation parameters; OBS-002.2.3 presets/modules) remain PROPOSED. OpenCode awaits separate regression assignment. OBS-001 and Codex Cloud remain deferred.
