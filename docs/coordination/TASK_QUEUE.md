# Task queue
OBS-000 verified; OBS-002.1 AUTHORIZED by owner. All other implementation slices remain PROPOSED. No live calls.
## OBS-001 — Phase 3.9.2 Cross-platform Stability
Lead Codex; independent review ChatGPT, Gemini if available. Proposed branch fix/phase-3.9.2. Reconcile public snapshot with local validated baseline; inspect Linux audit hypotheses. Reproduce stream cancellation/timeout race with offline fixtures; ensure idempotent close, backpressure and listener cleanup. Verify default loopback pairing, explicit hosted mode only if needed, platform-specific DPAPI tests and real local vault tests, preference race. Keep security and existing assertions. Report Windows/Linux checks, skipped checks and exact counts; no live calls. Do not undertake large database refactor.
## OBS-002 — Phase 3.10 Tavern Experience Redesign
Lead Gemini for optional isolated prototype; Codex for integration; ChatGPT review. Proposed branch design/phase-3.10. Start after owner authorization; prototype can be independent of stability code, integrate only after reconciliation. Prioritize shell, quick configuration, composer and message actions. Include safe Markdown, smart scroll and new conversation flow as capacity allows; scene reports/search/themes later slices. No world state persistence, regex/lore activation or gateway redesign. Preserve routes, session drafts, immutable configuration revisions, localization and mobile. Real screenshots and offline regression required.

## OBS-000 — Coordination inbound sync check
REVIEWED (read-only challenge matched in owner-relayed response). Gemini reads the mirrored inbox challenge and reports exact challenge text and visible baseline/limitations to owner. No code edits, no generation requests, no push required. OBS-001 remains deferred for Codex; OBS-002.1 is now explicitly authorized; subsequent slices remain proposed. Proposed first slice: application shell only (Tavern/Studio, chat-first, existing routes and retrievable panels). No backend changes.

## OBS-002.1 — Application Shell
AUTHORIZED 2026-12-11. Gemini only, experimental repository only. Follow [task specification](tasks/OBS-002.1.md). Owner may sync approved experimental checkpoints without force push. No official code publication or integration. Stop after this slice and submit evidence. OBS-001 and Codex Cloud remain deferred.

## OBS-002.1.1 — Application Shell Regression & Polish
AUTHORIZED 2026-12-11 for OpenCode / GLM 5.3 Flash only. OBS-002.1 published at dfd525efed71c8197fdc95c694c53d4cd06ea6e7; review incomplete, regression gate open. See [specification](tasks/OBS-002.1.1.md). Dedicated experimental branch fix/obs-002.1.1; no merge. Gemini pauses overlapping changes; OBS-002.2 and later remain proposed. OBS-001 and Codex Cloud deferred.
