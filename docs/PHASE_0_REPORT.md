# Phase 0 completion report

**Obsidian Tavern · 2026-12-10 · research and architecture complete.** The deliverable is a local planning repository. Implementation awaits explicit approval. No application code, scaffolding, live generation, personal installation changes or remote publication is part of this phase.

## 1. Sources and baseline

**Verified.** The [official SillyTavern release 1.19.1](https://github.com/SillyTavern/SillyTavern/releases/tag/1.19.1) resolves to [82b64a45c34facbc98ff4b9f33c067d3ccab6a17](https://github.com/SillyTavern/SillyTavern/commit/82b64a45c34facbc98ff4b9f33c067d3ccab6a17). Its [manifest](https://github.com/SillyTavern/SillyTavern/blob/82b64a45c34facbc98ff4b9f33c067d3ccab6a17/package.json#L113-L118) confirms the version and AGPL-3.0 declaration. The [audit](UPSTREAM_AUDIT.md) traces source at that commit, alongside the live [official manual](https://docs.sillytavern.app/). The [matrix](COMPATIBILITY_MATRIX.md) links the community V2 and V3 card specifications.

Read-only local evidence includes Obsidian Preset exports 0.9.7, 0.9.9.2 and 0.9.9.7, Laboratory and Laboratory Desktop documentation, scenario definitions, module metadata and regression-test sources. [Obsidian references](OBSIDIAN_REFERENCES.md) records hashes and limits. This was a static review. No upstream runtime comparison, Laboratory rerun, model request or end-to-end interoperability test was performed.

## 2. Architecture recommendation

Use an independent TypeScript and pnpm monorepo. A headless Node service coordinates domain engines, owns SQLite transactions and mediates provider access. Fastify serves a local React client built with Vite. Retain Electron for desktop delivery after the first offline slice. Keep Zod at application boundaries, Zustand optional for transient client state, Tailwind for UI styling, Vitest for headless checks and Playwright for browser workflows. [Decisions](DECISIONS.md) compares all thirteen choices and alternatives.

The central invariant is **only a selected, validated revision can change the active story**. Store immutable turns and snapshots behind branch pointers. Compare captured head and epoch at acceptance. Recompute a continued turn from its original parent, and filter every memory read by lineage and audience. Keep state proposals, drafts, reasoning and pending output separate. See [Architecture](ARCHITECTURE.md), [Data model](DATA_MODEL.md), [Prompt engine](PROMPT_ENGINE.md) and [Provider Gateway](PROVIDER_GATEWAY.md).

**Assumptions.** One local owner, possibly several windows, a local disk and an initially text-only workflow. Offline access to accepted stories is required. A remote model can receive selected context only through an approved profile.

## 3. Compatibility findings

- **Prompt behavior depends on configuration and operation.** Definitions, order, enabled flags, triggers, placement, overrides, context and provider transformations all affect the result. The documented same-depth role order and the inferred source order warrant a controlled probe. Group regeneration schedules normal replies.
- **Card envelopes and chat files are incomplete evidence.** PNG readers favor `ccv3`. A V3 marker alone cannot prove a complete V3 object. A JSONL transcript can retain swipes while omitting alternative futures, snapshot lineage and original continuation boundaries.
- **Preset evolution affects validation.** The two older samples enable sixteen trackers per order. The sampled 0.9.9.7 export enables four. Display-name matching can misclassify renamed modules. Resolve effective IDs, flags and mode before evaluating output.
- **All formats remain unvalidated.** The [matrix](COMPATIBILITY_MATRIX.md) defines import, export, loss and fixture requirements separately. A safe archive, a structural mapping and behavioral equivalence require different evidence.

## 4. Technical risks

| Risk | Proposed mitigation and evidence |
| --- | --- |
| Discarded generations alter future prompts | Transactional selection, branch epochs and per-read lineage checks. Run cancellation, stale-worker and positive-recall tests T02–T04 and T11. |
| Prompt drift and inaccurate budgeting | Versioned plans, stable ordering, explicit tokenizer provenance and final-wire checks. Use T05 and T10 before claiming parity. |
| Secrets or private content leave the machine | Host-only provisioning, scoped credentials, approved destinations, inert imports and sanitized diagnostics. Test with canaries and malicious inputs in T07 and T09. |
| Provider differences, interruption and cost | Normalize events and capabilities, account for every attempt and disable implicit retries. Simulate T06 before real use. |
| Data loss, packaging and licensing | Rehearse backup and restore, verify SQLite build and vault support, review licenses and retain original fixture provenance. See [Security](SECURITY.md). |

## 5. Missing inputs

The dedicated local Preset directory appeared empty. Independent sample exports were available, but an authoritative development revision, a designated canonical preset and versioned Laboratory exchange contract were not established. Missing validation inputs include redistributable fixtures and expected results, controlled wire captures for ambiguous upstream behavior, representative performance workloads and an approved live-provider test scope. No credentials are needed for the proposed offline slice.

## 6. Unresolved decisions

The owner still needs to select distribution licensing, first supported platforms, retention and encryption policy, real provider and tokenizer targets, the scope of legacy execution and the desired tracker acceptance policy. Engineering needs to prove a compatible runtime, SQLite binding and secure vault, then measure memory indexing and compaction needs. The [open decision register](DECISIONS.md) gives proposed defaults and decision points. These are outstanding choices, with no silent stack replacements.

## 7. Proposed Phase 1 plan

After approval, establish the workspace and test boundaries, build transactional repositories, prove revision operations with a small world and memory scenario, compile a native prompt, exercise a fake gateway and loopback Chat Completion server, then expose a minimal localized web client. Defer production credentials, paid calls, packaging, full interoperability and advanced retrieval. The [roadmap](ROADMAP.md) details the six work steps.

## 8. Proposed Phase 1 acceptance criteria

| Gate | Required demonstration |
| --- | --- |
| AC1 | Repeatable headless tests with enforced package boundaries and no external services. |
| AC2 | All defined revision operations, correct rollback and positive and negative evidence for memory isolation. |
| AC3 | Atomic recovery after crashes, conflicts, duplicate requests, late events and cancellation. |
| AC4 | Deterministic module order, simple character/persona/lore projection, trace and budget refusal before dispatch. |
| AC5 | Interchangeable fake and mock-backed adapters with discovery, streaming, errors, rates, usage and reasoning separation. |
| AC6 | Canary and origin checks demonstrate credential containment and restricted egress. |
| AC7 | Keyboard-accessible local UI supports streaming, cancellation, selection, reload and a second locale. |
| AC8 | Reproducible setup and recovery notes, sanitized test evidence and explicit remaining gaps. |

The [acceptance checklist](ROADMAP.md) maps to the [test catalog](TEST_STRATEGY.md). Every gate is pending. **Stop at Phase 0 until the user explicitly authorizes implementation.**
