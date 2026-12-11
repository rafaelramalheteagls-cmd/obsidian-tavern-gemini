# Decision log

**2026-12-10 · Phase 0.** Mandates come from the project brief. Recommendations are planning proposals. None of the proposed dependencies has been installed or locked. This is the historical proposal. The dated review below governs implementation.

## Mandates

| ID | Constraint | Consequence |
| --- | --- | --- |
| M01 | Independent local-first project | No fork, shared writable data root or changes to the existing ecosystem. Keep original work and licensed inputs traceable. |
| M02 | Chat Completion priority and replaceable providers | A provider-neutral message plan and server-only credentials are architectural boundaries. |
| M03 | English engineering artifacts, internationalization readiness and headless testing | Stable IDs, translated views, pure engines and isolated fixtures. |
| M04 | Documentation-only Phase 0 | No application skeleton, dependency files, runnable fixtures, packaging or Phase 1 work without explicit approval. No push without authorization. |

## Architecture proposals

| ID | Recommendation and reason | Cost, alternative and review trigger |
| --- | --- | --- |
| A01 | Local modular monolith with a headless service. A single owner simplifies offline operation and atomic updates. | More in-process coordination. Split processes only for demonstrated isolation, packaging or workload needs. Microservices would add deployment and recovery obligations. |
| A02 | Immutable revision tree, explicit derivation links, branch heads and snapshots. Replacements can be recovered and tested. | Higher storage cost than an editable transcript. Evaluate delta compression after measuring restore time. Full event sourcing would require durable replay of every reducer. |
| A03 | Commit accepted output, state and job intent in one transaction. Filter reads by lineage independently of invalidation jobs. | More guard checks than a mutable current state. Keep them unless a proven equivalent invariant replaces them. |
| A04 | Separate deterministic prompt planning, provider mapping and world reduction. | Requires explicit DTOs and traces. A universal provider-specific prompt string would lose role and provenance information. |
| A05 | Preserve safe original formats and adapt to a native schema. Keep executable imports inert by default. | Extra storage and lower initial behavioral coverage. A drop-in extension runtime would add security and licensing exposure. |
| A06 | Deliver a headless and minimal web slice first. Retain Electron as the desktop candidate and defer packaging. | Desktop integration risk remains. Revisit early if the selected vault or SQLite binding cannot be packaged safely. |

## Evaluation of the entire proposed stack

Criteria are local operation, testability, security boundaries, maintenance cost, packaging and portability. Alternatives are options to reconsider, with no silent substitutions. Linked documentation supports feature identification. The tradeoffs and timing are recommendations.

| Proposed technology | Recommendation and reason | Credible alternative and decision trigger |
| --- | --- | --- |
| [TypeScript](https://www.typescriptlang.org/docs/handbook/intro.html) | Keep strict types for contracts, exhaustive generation outcomes and ID separation. Runtime input still needs validation. | JavaScript with checked JSDoc reduces compilation overhead but weakens consistency for a large domain. Revisit only if tooling blocks deployment. |
| [React](https://react.dev/learn/thinking-in-react) | Keep for a composer, timeline and alternative views. Isolate frequently updated text to control rerenders. | Vue offers a different reactivity model. Compare with long histories if rendering or team familiarity becomes limiting. |
| [Vite](https://vite.dev/guide/) | Keep for local development and static UI builds. Keep client environment injection free of secrets. | A direct bundler setup gives tighter packaging control at higher maintenance cost. Revisit for reproducible offline builds if needed. |
| [Node.js](https://nodejs.org/en/learn/getting-started/introduction-to-nodejs) | Keep as the headless runtime. Shared language and cancellable I/O simplify testing. Move CPU-heavy parsing off the request loop. | Rust offers stronger isolation for selected native work with additional toolchains and bindings. Require measured bottlenecks or security needs. |
| [Fastify](https://fastify.dev/docs/latest/Reference/Validation-and-Serialization/) | Keep as a thin server boundary for validation, lifecycle and streaming. Use trusted schemas only. | Node HTTP reduces dependencies but shifts validation, errors and stream cleanup to the project. Reassess if framework integration dominates the service. |
| [Electron](https://www.electronjs.org/docs/latest/tutorial/security) | Retain for later desktop delivery and a common renderer. Budget for binary size, update cadence and strict process isolation. | Tauri can reduce bundled runtime cost, with Rust and system-webview variability. Evaluate on target operating systems before changing. |
| [SQLite](https://www.sqlite.org/wal.html) | Keep as a transactional local store for paths, snapshots and jobs. Verify the embedded engine, single-writer behavior and recovery. | JSONL is useful interchange but lacks multi-record publication. PostgreSQL would suit a future shared deployment with additional operations. |
| [Zod](https://zod.dev/basics) | Keep for runtime DTO and import validation with inferred types. Ensure one authoritative contract and test response serialization separately. | JSON Schema with TypeBox/Ajv may reduce Fastify schema bridging. Compare error fidelity, schema drift and performance before adopting either integration. |
| [Zustand](https://github.com/pmndrs/zustand) | Retain as optional web-only state for view selection and transient streams. Avoid duplicating durable narrative state. | React reducer and context suffice for a small view. Add the proposed store when cross-view updates justify it. |
| [Tailwind CSS](https://tailwindcss.com/docs/detecting-classes-in-source-files) | Retain for the interface with design tokens, logical spacing and statically discoverable classes. Avoid class names derived from imported text. | CSS Modules simplify independent style ownership. Revisit if accessibility, themes or localization produce excessive utility duplication. |
| [pnpm Workspaces](https://pnpm.io/workspaces) | Keep a shared lockfile and explicit workspace dependencies. Enforce graph constraints separately. | npm workspaces reduce extra tooling. Test packaging and isolated dependency resolution before reconsidering. |
| [Vitest](https://vitest.dev/guide/) | Keep for fast pure-engine, contract and temporary database tests in Node. Avoid implicit browser globals. | The Node test runner reduces dependencies. Compare TypeScript and fixture workflow if test infrastructure becomes costly. |
| [Playwright](https://playwright.dev/docs/intro) | Keep for a small real-browser suite. [Electron automation](https://playwright.dev/docs/api/class-electron) is experimental, so retain separate packaged smoke checks. | WebDriver-based desktop automation can cover platform-specific gaps but adds setup and driver maintenance. |

## Open decisions and defaults for planning

| ID | Decision still needed | Proposed default and point of resolution |
| --- | --- | --- |
| O1 | Distribution license, dependency approval and fixture rights | Keep private. Select the license before external distribution and clear each asset before inclusion. |
| O2 | Node, pnpm, Electron and SQLite binding/version combination | Before installing, compare supported versions, native ABI, packaged runtime, backups, foreign keys and WAL fixes. Pin a tested combination. |
| O3 | First supported desktop OS, vault backend, encryption and retention policy | Use fake credentials and disposable data initially. Test host provisioning, weak-backend refusal and rotation before live use. |
| O4 | First real model, tokenizer, context fallback and capability overrides | Use an explicitly bounded fake profile. Require fixture or controlled evidence before enabling a real profile. |
| O5 | Native tracker schema, trust and acceptance policy for ambiguous outputs | Start with a synthetic typed fact and explicit selection. Review full snapshot versus delta semantics, missing fields and user reconciliation before a broad protocol. |
| O6 | Exact legacy macro, group, regex and mixed-role compatibility targets | Preserve inertly. Choose an approved baseline and measure ambiguous behavior before enabling emulation. |
| O7 | Summary policy, vector index, snapshot compaction and performance targets | Start with lineage-filtered evidence and simple snapshots. Measure representative long conversations and restore latency before adding an index or pruning. |
| O8 | Laboratory exchange format and canonical preset | Keep fixtures independent until both projects agree on versioned metadata, permitted samples and review criteria. |

Promote a recommendation only after recording scope, owner approval where required, evidence, migration impact and rollback options. Preserve earlier decisions with their dates when superseded.

## 2026-12-10 · Approved Phase 0 review

The owner approved A01–A06 and authorized Phase 1 after a dedicated amendment commit. The earlier M04 stop was observed and is superseded by a stop after Phase 1. Keep the repository private and defer distribution licensing. Windows is the initial environment.

- **A07** replaces unconditional reasoning disposal with the five [gateway policies](PROVIDER_GATEWAY.md). Only Disabled operates in this slice.
- **A08** supersedes edit-only salvage with four [explicit partial actions](DATA_MODEL.md) under the same publication guards.
- **A09** replaces the grouped future phases with the [granular roadmap](ROADMAP.md). Keep all six Phase 1 steps and AC1–AC8. Phase 1.1 requires separate approval and bounded synthetic validation.
- **A10** keeps Local Only as the default and sole current deployment. Future LAN Access requires the [device and transport controls](SECURITY.md). No production Electron build or LAN listener in Phase 1.

## Phase 1 step 1 · Windows runtime

O2 for the offline server is resolved with Node 24.24.0 LTS, pnpm 11.25.0 and the bundled SQLite 3.54.1. The preinstalled 24.12.0 exposed SQLite 3.50.4. The workspace-local pin avoids changing the OS installation and provides the WAL fix and native backup capabilities. Use the built-in node:sqlite binding behind the repository port to avoid native addon build scripts. Its API stability is tracked separately from the stable Node and SQLite releases. Recheck it before runtime upgrades and Electron packaging. See [Node releases](https://nodejs.org/en/about/previous-releases), [SQLite API](https://nodejs.org/api/sqlite.html), [pnpm compatibility](https://pnpm.io/installation) and [installed dependency inventory](DEPENDENCIES.md).

Use the pinned TypeScript compiler and Oxc parser for import checks. Tests run in isolated processes with temporary roots and loopback-only networking. Browser tests use managed Playwright Chromium or an explicitly selected local Chromium executable. Keep dependency setup separate from offline acceptance.

## 2026-12-10 · Phase 1.1 source review before implementation

Reviewed commit cace46a. All seven findings are confirmed, with these scope clarifications.

| Evidence | Finding and disposition |
| --- | --- |
| packages/database/src/index.ts, SqliteRepository.write | load and validate traverse the complete state. Only changed records are written. Leave persistence unchanged. Before Phase 6 benchmark p50/p95 write, read, startup and recovery latency, peak memory and disk growth on 1k, 10k and 100k revisions with sibling branches and delayed jobs. Require a reviewed performance budget and compare any incremental approach against repository parity tests. |
| packages/provider-gateway/src/index.ts, cap | The two original adapters have fixed capabilities. Retain them and derive production limits from validated profile revisions. |
| apps/server/src/planner.ts, plan | Output is fixed at 512 even though the gateway ceiling is 1024. Separate a profile's configured reservation from the demo default. |
| packages/core/src/index.ts, messageCost | UTF-8 byte length divided by three with framing is an estimate. Inject a counter and keep reported usage separate. |
| packages/provider-gateway/src/index.ts, frames | Streaming requires DONE and ended choices. Nonstreaming bypasses DONE. Permit clean EOF only with explicit policy and sufficient per-choice evidence. |
| Same file, LoopbackGateway.run | Exposed fields signal presence without content. Inline markers have no parser. Add opt-in per-choice filtering without interpreting arbitrary markup. |
| apps/server/src/http.ts, session | One-use pairing and 12-hour expiration exist without renewal. Keep the restart fallback and allow explicit renewal of a valid authenticated session. |

The owner authorized the foundation only. No live provider discovery, inference, connection probes, paid requests or LAN exposure. Keep synthetic and production trust paths separate.

## 2026-12-10 · Profile and credential boundaries

Choose Windows DPAPI CurrentUser over a Credential Manager generic entry. Both rely on the user's Windows security boundary. DPAPI lets a private root contain independently removable, destination-bound records and supports isolated tests with built-in PowerShell and .NET. Credential Manager would centralize management but requires a second naming and native interop layer. The record filename hashes the serialized UUID and approved base. The same bytes supply additional entropy for encryption. This binding is public metadata. Windows account protection provides confidentiality. See [Microsoft ProtectedData](https://learn.microsoft.com/en-us/dotnet/api/system.security.cryptography.protecteddata).

Keep the browser outside provisioning and grant issuance. The server can compose a production gateway from the selected, validated snapshot. Recheck the snapshot before unlocking. A host must authorize a specific operation and issue one grant per adapter. The host remains trusted. Use direct [Node HTTPS](https://nodejs.org/api/https.html) with a vetted IPv4 address, original TLS server name and Host, no shared agent and no redirect handling. Reject alternate spellings and ports. This narrows supported destinations and avoids a second DNS lookup at connection time. IPv6-only, proxy-dependent and nonstandard-port providers remain unsupported.

The opt-in `finish-eof` compatibility policy models a provider that closes cleanly after framed terminal reasons for every choice. No vendor is assigned this policy without evidence. The default requires `[DONE]`. Separate fields and selected inline spans produce presence signals only. Durable reasoning and opaque-state replay remain disabled.


## 2026-12-10 · Phase 1.3 owner authorization and recovery

Keep demo, supervised review and reusable owner consent distinct. A paired browser sees a public version identifier and limits. Each deliberate request must match that version and the saved profile. The host rechecks the DPAPI ciphertext fingerprint, guard, operation and budget, then uses one internal permit bound to the compiled body. Saving a profile or changing selection conservatively revokes consent. No polling, automatic retries or fallback. A remembered grant is opt-in and rewritten before dispatch. Its local counters cannot establish a provider bill or resist a privileged rollback of local files.

Continue using immutable branch revisions. Completed alternatives and recoverable partials remain private candidates pending a decision. Prefixes use the original pre-response revision. Impersonation yields an editable draft only. A new pairing does not adopt old session candidates. Exposed textual reasoning can use a separate, explicitly enabled temporary display. No reasoning store was added.

Preserve the SQLite format. Only the built-in additive estimator can subtract individual trimmed message costs. Other counters must recount. Track application-level timings before considering incremental writes, pagination or virtualization. Require real browser captures and per-image reproduction notes under the development workflow.


## 2026-12-10 · Phase 2.2 local character records and images

Keep character heads, immutable revision history and collections on the existing SQLite connection in separate tables. New chronicles pin one character revision at creation. Subsequent edits affect only new chronicles. Character kinds are library labels. An explicit prompt field list excludes notes, embedded lorebook data and extensions.

Use Sharp 0.35.6 with the pinned Windows x64 binary to fully decode and normalize still PNG, JPEG and WebP files. This adds a server-only dependency because the host must verify decoded pixels before serving content. Store content-addressed, metadata-free WebP files beside the SQLite database. Saved historical image references take precedence over cleanup. The installed packages and licenses are recorded in the [dependency inventory](DEPENDENCIES.md). Review bundled library licensing before distribution. [Sharp installation and platform support](https://sharp.pixelplumbing.com/install/)


## 2026-12-10 · Phase 2.3 persona resolution

Resolve an active persona for a new chronicle in session override, campaign default, global default order. Skip missing or archived entries. Persist the chosen revision and source on the chronicle, including explicit absence when no persona resolves. Archived revisions remain readable by chronicles already bound to them. Legacy chronicles and the untouched ferry sample keep their earlier prompt projection.

Expose session and campaign inputs in the application service for Phase 2.4. The Persona Manager configures the global default. The persona prompt projection includes name, description, background, appearance and personality. Tags, private notes and avatar references remain local.


## 2026-12-10 · Phase 2.4 campaign and session provenance

Use the existing story ID as the session ID. Keep campaign membership and title separate from immutable narrative records. Store an immutable configuration revision when a session is created or its character or persona changes. Every new attempt pins the active configuration. Partial resumption retains the source attempt's configuration. A reviewed prompt is checked against the configuration again before dispatch. Legacy attempts keep their original story bindings, and migration adds a baseline configuration without rewriting them.

Campaign defaults are exact revisions for new sessions. Session selections can override those defaults. Capture the opening text at session creation and retain it across explicit revision changes. Campaign archives are read-only, and an active generation blocks archiving. Provider preference is local metadata and can be applied through the existing explicit profile selection. The campaign workflow uses a new remembered-grant file so pre-upgrade consent cannot reactivate.


## 2026-12-10 · Phase 2.5 card compatibility boundary

Keep structural card parsing in the compatibility package and image decoding in the host. Stage cards for explicit review. Store sanitized source metadata alongside the character revision and copy it when editing or duplicating. Imported overrides and unsupported features stay inert. Export a shareable projection with loss warnings. Re-encode PNG artwork so unrelated source metadata cannot leave the data root through card export. [Verified format scope](COMPATIBILITY_MATRIX.md#phase-25-card-boundaries)



## 2026-12-10 · Phase 2.6 appearance preferences

Extend the existing validated workspace preference document with allowlisted typography and visibility settings. Old documents keep their saved layout and receive defaults for the new fields. CSS applies local font stacks and discrete reading widths without loading external fonts or accepting raw CSS. Appearance and workspace resets affect their own controls and leave language, live disclosure and connection settings intact. Avatar and cover visibility governs reading and library views. Editing and import previews still show the local assets under review.



## 2026-12-10 · Phase 3.1 native preset boundary

Store preset heads and immutable full module/order snapshots in a separate SQLite aggregate. Bind exact revisions through existing campaign metadata and immutable session configurations. Keep the current planner and provider authorization path in place. The supplied Obsidian source is staged as bounded inert data and is excluded from the repository commit. Compatibility and Native planning share identifiers, orders and provider-independent output contracts. Defer macro evaluation, OMP parsing, React rendering and narrative effects to their named increments. [Phase 3 architecture](PHASE_3_ARCHITECTURE.md)

## 2026-12-10 · Phase 3.6 model revisions and context allocation

Store model capability and policy revisions in an atomic host-only document beside connection settings. Pins point to immutable revisions. Explicit session changes reuse the existing immutable configuration and attempt records. Keep credential binding and dispatch authority on the connection. Apply provider and model caps before accepting settings, projected messages and budgets. Count the final message sequence with a labeled estimator. Preserve the legacy path unless the owner selects a model profile or optional budget policy. Allow Adaptive omission of an authored optional module only when it is literal, nonstructural and independent. [Phase 3.6 report](PHASE_3_6_BUDGET_REPORT.md)

## 2026-12-11 · Phase 3.8 presentation and comparison

Keep Unified as the default OMP appearance. Persist Immersive in the existing workspace preferences and apply it at the renderer boundary. Both appearances consume the same parsed records and raw spans. The expanded module editor edits the ordinary shared draft and uses the same immutable save and stale-write checks.

Keep comparison on the guarded read-only Inspector path. Compare canonical and projected messages independently and label moves separately from content or role changes. Expose macro operation metadata, per-side budget shape and OMP contracts without promoting any comparison to a stored attempt. Keep the existing retention limits.

Run the Windows start script with the pinned Node executable. The launcher checks the executable version and bypasses the package-manager script runner for app start. Keep setup and installation as explicit steps. The owner validation command uses an exclusive directory and the pinned source hash, with a synthetic campaign and the default offline connection state. [Consolidation report](PHASE_3_8_CONSOLIDATION_REPORT.md)

## 2026-12-11 · Paired connection and credential setup

Accept a new API key only in a dedicated, bounded, paired same-origin submission. Return connection metadata and vault presence only. Preserve DPAPI CurrentUser protection, the existing profile and destination entropy, and the optional recovery script. Save encrypted changes atomically and invalidate the selected profile's live grant and pending approval on credential mutation. Require the old binding to be deleted before changing the base URL.

Allow saving a connection with an empty model while preparing or fetching its model ID. Chat review, authorization and dispatch require an explicit model. Use independent, expiring approvals for testing the models endpoint and fetching its model list. Both reuse the existing destination validation and transport with no inference. [API Connections hotfix](PHASE_3_API_USABILITY_HOTFIX.md)

## 2026-12-11 · Ordinary Connect and optional limits

The Connect action authorizes the saved profile after explicit billing consent. A regular connection enables the supported operations with unrestricted cumulative requests, cumulative estimated tokens and duration. Represent each unrestricted value as null. Keep per-request compilation, dispatch authorization, output limits and timeouts on their existing paths. Only an explicit user request can reach the provider.

Use the existing DPAPI v4 record and validate its stored counters and settings on pairing. Keep matching legacy finite limits, expiry, operations and billing consent intact. Persist new access only after the owner opts into restart restoration. Disconnect removes the remembered authorization, and bound profile or credential changes require fresh consent.

Show connection state in the chat header and keep optional limits and per-message review in the advanced panel. Store the exposed reasoning choice as a Generation preference. Older records retain their prior transient reasoning choice until the owner sets the new preference. [Live Access hotfix](PHASE_3_LIVE_ACCESS_USABILITY_HOTFIX.md)

## 2026-12-11 · Stream envelopes and tracker completion

Use a separate 4 MiB SSE envelope limit because per-event metadata can exhaust 1 MiB during an ordinary stream. Keep 1 MiB for JSON, keep the frame, event, response-content and deadline bounds, and retain safe visible partials for explicit review. A bound failure continues to prevent automatic publication.

Allow explicit completion of one deterministically located missing category, and validate the whole assembled response. A bounded wrapper correction can separate otherwise valid Continuity records. Keep the provider-visible patch, preserve the previous revision and decline repair when it would leave duplicate exact facts. [Phase 3.9 report](PHASE_3_9_RELIABILITY_POLISH_REPORT.md)
