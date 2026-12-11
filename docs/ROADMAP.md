# Roadmap and approval gates

## Phase 0 · Research & Architecture

Deliver the pinned audit, local ecosystem observations, proposal, compatibility limits, test plan and [completion report](PHASE_0_REPORT.md) in a local documentation-only commit. Stop. No application implementation or remote push is authorized by this phase.

## Phase 1 · Offline Foundation

**Approved 2026-12-10.** Deliver these six steps in order and validate each before committing. Only synthetic and local mock generation is authorized. Include explicit partial-output handling in step 3, Disabled reasoning in step 5 and responsive English and Brazilian Portuguese views in step 6.

| Order | Work after approval | Exit evidence |
| --- | --- | --- |
| 1 | Resolve toolchain and SQLite binding for the first delivery environment. Establish pnpm boundaries, strict TypeScript, versioned contracts, a local test root, resource limits and a default-deny network test harness. | A clean dependency and license inventory, import boundary checks and a headless test entry point. |
| 2 | Define revision, branch, snapshot, attempt and receipt records. Implement in-memory and SQLite repositories, transactional promotion, migrations, backup and recovery. | Same repository assertions on both backends, including injected failures and reopen. |
| 3 | Implement normal, alternatives, regeneration, selection, Continue, Impersonate draft, editing, fork and rollback. Use a synthetic world fact, audience rule and source-linked memory to expose contamination. | An offline scenario proves selected-state isolation before any model integration. |
| 4 | Add an original character and persona projection, one bounded keyed lore rule, minimal safe substitutions, ordered modules, mode filters, depth, token ledger and trace. | Stable plan digests and expected refusals for unsupported or oversized requests. |
| 5 | Add a fake adapter and an OpenAI-compatible adapter pointed only at a loopback mock. Exercise discovery, capabilities, options, cancellation, cooldown, usage and reasoning separation with an ephemeral host-only canary. | Conformance and security tests pass without a live account. |
| 6 | Expose authenticated local routes and a small React client. Demonstrate send, preview, cancel, alternative selection, reload and prompt-cost inspection. Add localized UI messages, browser checks and a written recovery procedure. | Repeat the headless scenario through the UI for the supported interactions and review sanitized results. |

### Phase 1 acceptance criteria

All eight gates passed for the offline scope on 2026-12-10. See the [acceptance report](PHASE_1_REPORT.md) for evidence, failures resolved and limits.

- [x] **AC1 · T01.** A documented headless run works from a clean checkout after dependency installation. All engine tests run without Electron, a graphical environment, external network, real credentials or personal data. Invalid internal dependencies are detected.
- [x] **AC2 · T02, T11.** All listed operations work headlessly. The purse trace yields 7, then 8, then 7, then 10 after rollback. An authorized branch retains its positive memory. No discarded, stale, private or sibling marker appears in a forbidden projection.
- [x] **AC3 · T03, T04.** Reopen and backup restore preserve accepted history, head and snapshot. Failure injection shows atomic publication. Duplicate command, stale epoch, abort and late completion tests produce at most one eligible acceptance and no silent resubmission.
- [x] **AC4 · T05.** A native module fixture, one character/persona pair and a simple lore entry produce deterministic roles, mode and depth decisions, budget and trace. An unsatisfiable required request makes zero transport calls.
- [x] **AC5 · T06.** Both adapter paths satisfy the same contract. The loopback server records expected discovery and request fields. Stream interruption, nonstream responses, empty output, rate limiting and cancellation yield explicit outcomes. Usage provenance and reasoning stay separate.
- [x] **AC6 · T07.** Only an approved mock destination can receive the synthetic key. No canary appears in renderer-visible data, durable storage, diagnostics or exports. Cross-origin and unauthorized actions are rejected.
- [x] **AC7 · T08.** The local web view supports the stated interactions with keyboard access, English and a second test locale. A reload after cancellation shows the same durable selection as the server.
- [x] **AC8 · review.** Deliver repeatable setup, tests, migration and recovery notes, known limitations and a sanitized acceptance report. Existing projects remain independent. No assertion of desktop, live-provider or file-format parity is required.

The minimal memory, lore and world implementations must enforce the stated invariants. Full tracker parsing, legacy preset execution, import/export coverage, desktop packaging, production credential storage, live inference, advanced retrieval and group scheduling remain outside this proposed slice.

## Phase 1.1 · Real Provider Foundation

The offline foundation includes provider profiles, Windows credential protection and explicit stream policies. [Supervised validation](PHASE_1_1_VALIDATION_PLAN.md) remains pending. Benchmark complete-state SQLite reads and writes before the full Memory Engine as specified in [Decisions](DECISIONS.md).

### Live validation gate

Separate approval required. Select specific OpenAI-compatible endpoints, synthetic input hashes, authorized host provisioning, hard attempt and cost ceilings, a retention window and abort conditions. Compare normalized and wire behavior, terminal semantics, measured usage, timeouts and redaction under supervision. No credentials or live requests during Phase 1.

## Further review gates

Each increment requires review before entry. These gates supersede the earlier grouped roadmap.

| Phase | Scope | Review evidence |
| --- | --- | --- |
| 2 | Chat & Character Management | Editing, participants, longer histories and recovery |
| 3 | Obsidian Prompt Engine | Native module contracts and deterministic traces |
| 4 | SillyTavern Compatibility | Per-format T09 and selected T10 evidence |
| 5 | World Engine | Validated state changes, actor knowledge and lore timing |
| 6 | Memory Engine | Summary provenance, compaction and T11 comparisons |
| 7 | Laboratory Integration | Approved exchange format and T12 evidence |
| 8 | Creator Studio | Authoring safety, validation and preview |
| 9 | Desktop & Mobile Release | Packaged isolation, OS vault, device access, upgrade and distribution review |
