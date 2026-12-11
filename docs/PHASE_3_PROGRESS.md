# Phase 3 progress

## 3.1 · Native Preset Architecture

Implemented and verified offline on 10 December 2026. Implementation commit `fe9e016`. This is a headless architecture stage. The app has no new controls, and no new screenshots were required.

- Audited the supplied Obsidian v0.9.9.7 source. Its 160 definitions contain 20 decorative separators and 140 nonseparator entries. Both orders have 69 enabled entries. The file includes eight markers, 16 trackers, 17 diegetic schemas and 125 regex scripts, of which 120 are enabled in the source. The audit verifies original prompt text, ordered scopes and all preserved settings and extensions. [Source hash and contract inventory](OBSIDIAN_PRESET_INVENTORY.md)
- Added immutable preset and module revisions, scoped order definitions, exact campaign/session binding metadata and a headless activation trace. The v5 migration adds two tables. The migration test passes both in place and from a validated v4 backup. Earlier schema migration cases remain in the suite.
- Defined Compatibility and Native activation planning for the supplied source. Verified actual-source Native activation gives 66 ordered items for normal, 66 for Continue and 11 for Impersonate. These are activation counts before macro evaluation, placement or budgeting. The current generation planner still uses the prior behavior.
- Defined distinct raw, parsed, rendered and proposed-state OMP interfaces. Scripts, HTML, macros and imported overrides have no execution path. No provider connection or authorization was modified.

| Offline verification | Result |
| --- | --- |
| `.\tavern.cmd check` | TypeScript and package boundaries passed |
| `.\tavern.cmd run build` | 122 modules, passed in 259 ms |
| `.\tavern.cmd test` | 135 passed across 20 files in 7.96 s, zero failed or skipped |
| `.\tavern.cmd run browser` | 12 passed in 38.1 s, one installed Chrome worker, zero failed or skipped |
| Supplied preset audit | Exit 0, source preservation and selected activation contracts verified |
| `git diff --check` | Passed |
| External inference requests | 0 |

The previous 129 Vitest and 12 Playwright cases were retained. Six new cases exercise safe source preservation, trigger filters and conflict decisions, graph validation, immutable revisions and bindings across both repositories, and v4 migration and restore. The v2 and v3 migration fixtures remove the two new tables before replaying their original tests.

Later increments still need the manager UI, message compilation from assigned presets, macro execution policy, parser, rendering and full budget integration. Pinned upstream behavioral parity remains unverified. The supplied reference and other local projects were left untouched. [Phase 3.2–3.8 implementation sequence](PHASE_3_ARCHITECTURE.md#implementation-sequence) · [Preserved owner live-validation backlog](PHASE_1_3_FOLLOWUP_BACKLOG.md)

Phase 3.2 is recorded below.



## 3.2 · Preset & Module Manager

Implemented and verified offline on 10 December 2026. Implementation commit `4cbf601`.

- The Obsidian Engine workspace has a Library, Quick Configuration, Module Manager, Advanced Protocols and Revision History. The contextual panel shows the selected Engine view, preset, revision, scope and enabled count. The workspace keeps the established theme, appearance preferences, drawers and EN/PT-BR interface.
- Import stages the supplied Obsidian JSON in memory, shows its hash, inventory and warnings, then requires explicit confirmation. The Library supports native creation, duplication, archive, restore and historical revision selection. Saving or restoring configuration appends an immutable revision. Stale submissions and invalid module relationships are rejected.
- Quick Configuration uses verified source IDs and edits the same scoped draft as Module Manager. Modules can be filtered, edited, duplicated and moved between categories. Keyboard controls move entries in the selected prompt order. The source definition sequence and other scopes are preserved. Advanced Protocols exposes triggers, placement, override and schema references, dependencies and conflict rules.
- Offline previews report selected and excluded modules, effective order and conflict/dependency reasons for the two strategies and supported modes. Campaign defaults pin new managed sessions. Existing sessions and historical attempts keep their prior configuration unless the owner explicitly changes a session binding. Removing a binding records an explicit absence.
- Preset bindings and activation previews do not change outgoing prompts. Imported settings, macros, regex scripts and HTML stay inert. No provider profiles or live authorization were changed.

| Offline verification | Result |
| --- | --- |
| `.\tavern.cmd check` | TypeScript and package boundaries passed |
| `.\tavern.cmd run build` | 126 modules in 231 ms |
| `.\tavern.cmd test` | 138 passed across 21 files in 5.94 s |
| `.\tavern.cmd run browser` | 13 passed in 38.0 s, one installed Chrome worker, supplied Obsidian reference |
| `.\tavern.cmd run browser engine.spec.ts` | 1 passed in 4.3 s with the synthetic fixture |
| Supplied preset audit | Exit 0, source SHA-256 and inventory unchanged |
| Actual captures | 12 verified by dimensions and byte equality against Playwright originals |
| External inference requests | 0 |

All 135 prior Vitest and 12 prior Playwright cases were retained. The final runs had zero failures or skips. Schema v5 is unchanged. Existing migration, credential and narrative tests remain in the suite.

The importer covers the verified Obsidian ST dialect. Order scopes can be edited individually, and their creation or deletion is outside this increment. Schema references point to verified imported definitions. The token display estimates raw text by UTF-8 byte length before expansion. Mobile evidence uses Chrome viewport emulation. Module names and content retain the source language. Macro execution, prompt compilation from assigned presets, OMP parsing and rendering remain later work. [Exact test results](evidence/phase-3/3.2/TEST_RESULTS.md) · [Visual evidence index](evidence/phase-3/3.2/INDEX.md)

Phase 3.3 is recorded below.



## 3.3 · Prompt Compiler & Activation

Implemented and verified offline on 10 December 2026. Implementation commit `2065c5d`. The verification commit is titled “Record Phase 3.3 verification and compilation evidence.”

- Bound compilation uses the existing activation planner and provider-independent message contract. It pins the selected revision, scope, strategy, session configuration, actors, accepted branch lineage and effective generation settings. A simulated attempt supplies the exact base, operation and Continue prefix before any generation write. A complete plan carries its SHA-256 fingerprint to the existing gateway. Historical attempts keep their original configuration and compilation provenance.
- The bound path projects the eight audited markers through trusted fields, authorized demo lore and accepted history. A missing history marker gets one explicitly traced history anchor. The bound path adds no legacy prompt blocks or unrelated memories. Duplicate or unknown active markers block dispatch. The original legacy pipeline remains the path for unbound sessions.
- Relative modules follow the selected scope. Depth zero follows the newest history item. Positive depth inserts earlier and clamps at the oldest boundary. Ties use ascending injection order and then scope order. Source roles, omitted roles, override flags, activation reasons and final indexes or blocked placements remain inspectable. Explicit roles and history roles survive materialization. Omitted literal roles use Tavern's system default. The bound path checks the same token estimator, output reserve and safety margin. It blocks oversized input instead of trimming a required block.
- The Inspector shows complete compilation or blocking diagnostics and the fingerprint. The Engine activation preview remains selection-only. Unsupported macro syntax, prompt-changing regex or unresolved mode controls block dispatch. The complete provider path retains the existing authorization, cancellation and acceptance gates. A refused or stale preflight leaves no attempt, narrative revision or live reservation.

### Supplied source findings

Both preserved source scopes activate 66 entries for Normal, Continue, Regenerate and generated alternative, and 11 for Impersonate in Native activation. In the examined Normal request, O02, O04 and Chat History are relative. Enabled Lean Reasoning sits at depth 0, injection order 980. Adaptive is disabled in that order. X01 and X02 are excluded by the Normal trigger. O01 is active and macro-blocked. Both compilation strategies and both scopes produced zero messages for dispatch. The probe recorded ten unresolved macro modules and an overflow at the fixture's 8,192-token context. The fingerprints and diagnostic counts are saved without the original templates. [Deterministic fixtures](evidence/phase-3/3.3/COMPILATION_FIXTURES.json)

### Verification

| Check | Exact result |
| --- | --- |
| `.\tavern.cmd check` | TypeScript and package boundaries passed |
| `.\tavern.cmd run build` | 127 modules, 221 ms, existing Vite size threshold warning for a 500.61 kB chunk |
| `.\tavern.cmd test` | 145 passed across 22 files in 9.61 s on the isolated serial run |
| `.\tavern.cmd run browser` | 14 passed in 56.6 s with the supplied reference and one Chrome worker |
| Compiled evidence audit | Byte-identical on a second run. Preview and mock dispatch message hashes and plan fingerprints matched. |
| Visual evidence | Three actual screenshots, verified by dimensions and SHA-256 |
| External inference requests | 0 |

All 138 prior Vitest and 13 prior Playwright cases were retained. The combined run hit the existing launch test's startup deadline once. The complete serial rerun passed with zero failures or skips. Schema v5 is unchanged. [Exact test results](evidence/phase-3/3.3/TEST_RESULTS.md) · [Screenshot index](evidence/phase-3/3.3/INDEX.md)

### Compatibility boundary and Phase 3.4

The supported literal subset is verified against Tavern's deterministic fixtures and the placement observations in the pinned upstream audit. SillyTavern same-role merging, mixed-role tie behavior, provider prefill and complete O01/O04/S01/X01 behavior remain unverified. Group trigger compilation is covered by the headless contract. Tavern has no new group orchestration in this increment. World Info After has no approved source, and the built-in ferry lore is the only World Info Before provider in scope. Custom lorebook activation remains deferred.

Phase 3.4 still needs bounded per-generation macro semantics, source declaration order, external mode controls, Continue nudge or prefill behavior, player-only impersonation and full mode-specific output rules. Phase 3.3 does not activate imported scripts or settings. [Pinned source audit](UPSTREAM_AUDIT.md) · [Phase 3 architecture](PHASE_3_ARCHITECTURE.md)

Phase 3.4 is recorded below.



## 3.4 · Generation Protocols & Macros

Implemented and verified offline on 10 December 2026. Implementation commit `06bd334`. The verification commit is titled “Record Phase 3.4 compatibility and review evidence.”

- The bound compiler evaluates the verified flat `setvar`, `getvar`, `trim`, `user` and `char` forms. Each generation gets a fresh variable map. The trace separates declaration index, macro evaluation index and emitted position, and records macro-only operations without variable values. Nested or unknown syntax and unsafe limits block dispatch.
- Compatibility retains the source scope and triggers. Native resolves deterministic conflicts before evaluation. O01, O02 and O04 retain the fresh output contract. Continue uses S01, X02 and the source nudge, with the verified postfix added to the new suffix and the prior accepted reply preserved. Impersonate uses the resolved player and X01 with the supplied player-only prompt. Supplemental NPC markers are suppressed and the Chat Engine retains a draft.
- The supplied source compiled in both scopes and strategies at 32,000 context with 1,024 or 8,192 output tokens reserved. At 8,192 context with 512 or 1,024 output tokens, the audited Normal, Regenerate, generated Alternative, group and Continue cases were blocked by budget. Impersonate fit all four cases. The audit fixture estimated 13,465 input tokens for fresh modes, 13,272 for Continue and 765 for Impersonate. Those values are workload-specific and include estimated message overhead.
- The Inspector can preview supported operations, show selected contracts and display the macro ledger. The full Inspector redesign remains in the Phase 3.7 backlog. The original file, existing authorization behavior and unrelated projects were preserved.

| Verification | Exact result |
| --- | --- |
| `.\tavern.cmd check` | TypeScript and package boundaries passed |
| `.\tavern.cmd run build` | 127 modules in 281 ms. Vite reported the 503.40 kB chunk above its 500 kB warning threshold. |
| `.\tavern.cmd test` | 154 passed across 24 files in 8.26 s |
| `.\tavern.cmd run browser` | 15 passed in 49.1 s using one Chrome worker, after Vitest exited |
| Reference audit | 96 budget and mode combinations, unchanged source SHA-256, byte-identical evidence on repeat |
| Visual evidence | Six verified actual captures |
| External inference requests | 0 |

All 145 previous Vitest and 14 previous Playwright cases remain present. The final serial runs had zero failures or skips. Older blocking fixtures now use unsupported syntax or the real reference’s measured budget refusal. In the audit, a synthetic expanded plan matched the mock gateway’s messages and persisted compilation fingerprint.

Provider prefill, nested macros, upstream role merging and mixed-role tie parity remain unverified. Tavern leaves pure and mixed OOC decisions to the source instructions. An incomplete or complete-looking Continue prefix stays opaque until the OMP parser is available. Phase 3.5 also owns structural validation and rendering. [Compatibility report](PHASE_3_4_MACRO_COMPATIBILITY.md) · [Test results](evidence/phase-3/3.4/TEST_RESULTS.md) · [Evidence index](evidence/phase-3/3.4/INDEX.md)

Phase 3.5 is recorded below.

## 3.5 · OMP Parser & Native Rendering

Implemented and verified offline on 10 December 2026. Implementation commit `f9999b9`.

- The source-backed v1 registry and bounded parser cover all 16 tracker and 17 diegetic schemas, keeping exact raw text and source spans. New attempts freeze the OMP contract in their existing compilation provenance. The renderer follows each accepted revision and keeps unrelated presets on the original chat path.
- Native Continue classifies the cutoff and joins the new suffix to a supported incomplete prefix without adding a space. Compatibility Mode keeps the source postfix. OOC intent, adaptive World End and unsupported or malformed structures are surfaced without semantic guesses or automatic repairs.
- Read-only Nexus, tracker and inline interface renderers use the established theme and persist EN/PT-BR presentation preferences. The World and Memory Engines receive no OMP state proposals. All 27 actual desktop and mobile images are indexed with reproduction steps.
- The complete serial run passed 196 Vitest and 16 Playwright cases, retaining all 154 and 15 preceding cases. TypeScript, package boundaries and the production build passed. The largest JavaScript chunk is 486.80 kB with no chunk warning. External inference requests were zero.

Full World and Memory Engine processing remains deferred. Phase 3.6 is recorded below. [OMP report](PHASE_3_5_OMP_REPORT.md) · [Exact test results](evidence/phase-3/3.5/TEST_RESULTS.md) · [Visual evidence](evidence/phase-3/3.5/INDEX.md)

## 3.6 · Model Profiles & Context Budget

Implemented and verified offline on 10 December 2026. Implementation commit `d0e81ff`.

- Reusable model revisions participate in connection and explicit session selection. The planner pins effective values and reports provenance and capability assumptions. Provider and model limits remain authoritative, and imported settings fill eligible unset defaults only after explicit opt-in.
- The Prompt Engine counts projected messages and exposes the ledger through the existing Inspector. Strict, History Priority and Adaptive Budget protect required OMP instructions and the current narrative operation. Model Profiles, compatibility controls and compact chat estimates are available in EN and PT-BR.
- The actual-source audit measured 2,700 configurations from both original scopes and both strategies. The short Compatibility estimates reproduce Phase 3.4. In the 96-turn, 32,000-context Normal fixture, Strict blocks at 36,880 tokens, History Priority fits at 30,789 and Adaptive fits at 30,778.
- TypeScript, package boundaries and the production build passed. The complete serial verification passed 207 Vitest and 17 Playwright cases, with all 196 and 16 previous cases retained. The review evidence includes twelve application captures. External provider requests were zero.

Phase 3.7 is recorded below. [Budget report](PHASE_3_6_BUDGET_REPORT.md) · [Exact results](evidence/phase-3/3.6/TEST_RESULTS.md) · [Visual evidence](evidence/phase-3/3.6/INDEX.md)

## 3.7 · Prompt Inspector Pro

Implemented and verified offline on 11 December 2026. Implementation commit `2011368`.

- Quick Inspector shows compact status and budget estimates. Prompt Inspector Pro adds a wider desktop workspace, fullscreen, mobile navigation, search, filters and EN/PT-BR. It shows canonical messages, actual projected roles and safe request parameters from the existing compiler and Gateway.
- The overview links activation decisions to emitted messages and organizes macros, budgets, resolved settings and OMP contracts. It distinguishes previews, blocked compilations, retained attempts and observed transport.
- Offline comparison uses one guarded snapshot and the same draft for both sides. Historical evidence keeps stored provenance and shows exact request content only when retained. The bounded redacted export contains metadata and downloads locally.
- TypeScript, package boundaries and the production build passed. The serial run passed 214 Vitest and 18 Playwright cases, retaining the previous 207 and 17. The main JavaScript entry is 483.44 kB and the lazy Inspector chunk is 62.25 kB. Twenty actual captures and the deterministic comparison fixtures are indexed. External provider requests were zero.

[Inspector report](PHASE_3_7_INSPECTOR_REPORT.md) · [Exact verification](evidence/phase-3/3.7/TEST_RESULTS.md) · [Visual evidence](evidence/phase-3/3.7/INDEX.md)

## 3.8 · Obsidian Import & Consolidation

Implemented and verified offline on 11 December 2026. Implementation commit `e1b012b`.

- The browser imported the actual digest-pinned reference, verified preservation, created and pinned an immutable revision, and exercised five operations with an offline model. Both original scopes were compared in the existing Inspector, including canonical and projected message differences, macro evidence and OMP contracts.
- Optional Immersive presentation covers all 17 diegetic interfaces with the same parsed and raw content. The Module Manager has expanded content editing and clearer protocol/category cues. Inspector comparison and mobile controls were refined. The Windows launcher checks and runs the pinned Node version for startup.
- TypeScript and boundaries passed. Vite built 144 modules in 510 ms, with a 483.67 kB main entry. The serial suite passed 216 Vitest and 19 Playwright cases with all 214 and 18 prior cases retained. The review includes 37 actual screenshots. External inference and discovery requests were zero.
- The isolated synthetic owner practice root was prepared with the pinned reference and live disabled. Provider availability, entitlement, parameters and generation behavior still require separate owner verification. Phase 4 awaits approval.

[Phase 3 report and gates](PHASE_3_REPORT.md) · [Consolidation](PHASE_3_8_CONSOLIDATION_REPORT.md) · [Exact verification](evidence/phase-3/3.8/TEST_RESULTS.md) · [Visual evidence](evidence/phase-3/3.8/INDEX.md) · [Owner checklist](PHASE_3_MANUAL_CHECKLIST.md)
