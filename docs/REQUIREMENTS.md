# Requirements and traceability

**Status.** M identifies a user mandate. R identifies a proposed product requirement derived from the brief. P0 is research and planning. P1 and later refer to conditional delivery targets. A design or test description is never a passing implementation result.

| ID | Basis | Requirement | Earliest evidence |
| --- | --- | --- | --- |
| GOV-01 | M | Independent repository and original work. Leave existing Obsidian projects and the personal SillyTavern installation unchanged. No copied upstream implementation. No unauthorized remote publication. | P0 repository inventory, [audit](UPSTREAM_AUDIT.md) and [reference record](OBSIDIAN_REFERENCES.md) |
| GOV-02 | M | Stop after research, architecture and a local documentation commit. Require explicit approval before implementation. | P0 [report](PHASE_0_REPORT.md) and Git history |
| GOV-03 | M | Track source and license provenance, use English technical artifacts and prepare localization. | P0 [security](SECURITY.md) and [architecture](ARCHITECTURE.md), P1 T08 |
| ARC-01 | M | Web, server and desktop boundaries with independently testable domain engines, explicit ports and contracts. | P1 T01, desktop later |
| LOC-01 | M | Keep canonical data in a dedicated local root. Support offline creation, reads, edits, recovery, branching and eventual export without remote services. | P1 T02–T03, export later T09 |
| CHAT-01 | M | Version user and assistant turns, selection, alternatives, regeneration, continuation, impersonation, edits and branches. Distinguish existing swipe selection from generation. | P1 T02–T04 |
| STATE-01 | M | Publish selected text and matching state together. Support rollback. Exclude pending, abandoned, stale and sibling outputs from active narrative, lore and memory. | P1 T02–T04, T11 |
| MEM-01 | M | Maintain source-backed memory with audience, revision eligibility and invalidation. Enable advanced retrieval and compaction in later increments. | P1 eligibility T11, later summaries and indexes |
| PROMPT-01 | M | Native modular Chat Completion assembly with order, roles, triggers, depth, safe substitution, trace and explicit token limits. | P1 T05, extended module sets later T10 |
| LORE-01 | M | Resolve character, persona and lore sources with bounded activation, recursion, timing and placement. | P1 basic projections, later T10 |
| API-01 | M | Replaceable providers, custom OpenAI-compatible endpoints, discovery, capability checks, parameter validation, streaming, cancellation, normalized errors, rate limits and token accounting. | P1 T06 with mock endpoint, real adapters later |
| SEC-01 | M | Credentials remain outside browser and renderer clients. Apply a trusted provisioning path, protected storage, egress restrictions and safe logging. | P1 T07 with fake credentials, platform vault tests before live use |
| COMP-01 | M | Document import and export for both card versions, PNG, World Info, JSONL, personas, Chat Completion presets and regex scripts. Report limitations and preserve safe unknown data. | P0 [matrix](COMPATIBILITY_MATRIX.md), later T09 |
| QA-01 | M | Enable headless testing, deterministic regression and future Laboratory comparison without requiring paid calls. | P1 T01–T07 and T11, later T12 |
| UI-01 | R | A minimal localized web view shows selected path, streaming preview, cancellation, alternatives, errors and prompt costs. Keyboard operation and visible focus are required. | P1 T08 |
| SAFE-01 | R | Use bounded parsing, inert imports, validated state proposals and atomic migrations with restore rehearsal. | P1 T03, T07 and later T09 |
| OPS-01 | R | Deduplicate repeated commands, expose measured and estimated usage separately and prohibit automatic paid retries. | P1 T04 and T06 |

The [test catalog](TEST_STRATEGY.md) defines the evidence IDs. The [roadmap](ROADMAP.md) narrows each P1 requirement to a demonstrable slice. Full product breadth is a later goal.

## Acceptance principles

1. Check narrative reachability and audience on every read, including cached summaries and background completions. A missing fact and a confirmed deletion have different meanings.
2. Reject invalid, over-budget, unauthorized and stale requests before they can change the selected story. A sent user message remains a valid independent action if its reply fails.
3. Make failure diagnosable without exposing payloads. Give the user a stable reason, current operation state and a safe recovery action. Preserve the prior selection on failed replacement.
4. Require measurable evidence before claiming compatibility or provider support. Bound input sizes, timeouts and recursion. Exact thresholds, performance targets, supported platforms and retention periods need representative workload evidence and an owner decision.
5. No silent stack substitutions, hidden network dependencies, paid baseline tests or automatic publication. Any approved change of scope updates the decision log, affected requirements and acceptance tests together.
