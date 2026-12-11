# Phase 3 native preset architecture

Phase 3.1 adds a headless foundation around the existing Prompt Engine. Tavern continues to use its current planner, role/content message contract, context budgeting, Prompt Inspector and Provider Gateway for every generation. Preset decoding, revision storage, session binding and activation planning are callable headlessly. The staged module plan is outside generation until a later approved increment wires it in.

## Domain and persistence

| Contract | Phase 3.1 representation |
| --- | --- |
| Preset and revisions | A stable preset ID points to its current immutable revision. Editing appends a revision with the previous revision ID and a monotonic number. Source provenance records dialect, version, exact byte hash and warnings. |
| Modules and placement | A module ID is scoped to a preset. The enclosing preset revision identifies the exact module revision, including unchanged modules in each snapshot. Definitions carry category, kind, source label, original metadata, optional role, placement, trigger filter and override policy. Orders have their own IDs and retain rows in sequence with enabled flags. |
| Context and output | Marker slots are explicit. The output contract references fresh, continuation, integrity and routing modules. Tracker and diegetic references identify source module, tag and contract version. Narrative preference projection keeps active modules and records interpretation still required. |
| Model and trace | A future compilation records the exact preset binding, strategy, trigger, policy version, effective settings, model profile ID and fingerprint when used, and plan digest. The current activation trace records module, revision, source position and deterministic inclusion or suppression reason. The existing compile trace remains responsible for costs and placements. |

SQLite v5 adds only `presets` and `presetRevisions`. The aggregate is separate from narrative history and is read by the headless preset service on demand. Bindings go into the existing campaign metadata and immutable session configuration. The session binding names a preset, exact revision, order and strategy. A deliberately bound session can use a selected revision, a campaign default, a supplied global default or explicit absence. The binding is resolved and copied at the time of that action. Reads and ordinary session creation do not re-resolve an older configuration. Future manager wiring can resolve the defaults once at session creation.

A preset import stages data without writing. An explicit save writes the head and the revision atomically. It does not create a default, change a connection or execute a template. Updating a preset head leaves earlier configuration and attempt references intact. The existing attempt configuration pointer anchors historical lookup. An optional future compilation record is checked against that binding and must be present at attempt creation to become part of immutable provenance. Phase 3.1 emits no such record from the existing planner.

## Compilation strategies

| Strategy | Phase 3.1 behavior | Planned message compilation |
| --- | --- | --- |
| Compatibility Mode | Use the explicit order and source trigger aliases. Keep source priority and override metadata. Retain raw macro templates. | Reproduce reviewed source macro and ordering behavior using the audited fixtures. An isolated variable scope supports the reviewed subset of `setvar`, `getvar` and `trim` with `user` and `char` substitution. Freeze declaration order and evaluate each supported declaration once. Unsupported behavior gets a diagnostic and cannot establish equivalent execution. |
| Native Mode | Resolve enabled modules, mode filters, output exclusions, dependencies and named conflicts into a trace with a stable order. | Resolve structured preferences and authorized marker slots, place and budget blocks through the existing Prompt Engine, and emit the same provider-independent role/content contract. Keep source templates inert unless their behavior is supported and selected. |

The source's swipe trigger corresponds to a generated alternative. Selecting a saved swipe does not compile. Group context uses the group trigger for fresh modes. Continue and Impersonate keep their own triggers. Native eligibility is applied before precedence. Required references are pruned before and after ranked conflict rules. An `after` dependency checks selected order and a `requires` edge never enables a disabled target. Duplicate keys, graph cycles and unknown references stop validation. No choice is made based on scene interpretation.

Native policies record why Adaptive suppresses Lean, why the shortest active length wins, which explicit creativity suppresses Balanced, and why Opening + End suppresses Opening Only when T01 is active. Both World overrides are suppressed without T01. Impersonate excludes tracker and diegetic contracts. Continue selects S01 where enabled and excludes O01. Style fit, selection among explicit creativity choices, whether numeric rules apply, and transitions that call for Fade to Black depend on narrative context. The source rules remain available for later review. Pure OOC recognition and the treatment of malformed prefixes are future protocol decisions.

Both strategies will compile a frozen input to existing `Message` values and use the existing gateway for wire projection and dispatch authorization. Runtime variables must exist only inside one compilation. Never interpolate user or model content and then parse it as source syntax. Bound macro input, steps, nesting and output before enabling evaluation. Full SillyTavern parity remains unverified.

## OMP boundaries

Phase 3.1 keeps separate interfaces for exact visible raw response with provenance, parsed records and source spans, presentation-safe render blocks and proposed state changes with an expected narrative guard and evidence spans. A future parser receives explicit byte, record and nesting limits and returns structural status and diagnostics. React rendering consumes text and typed panels through controlled components. Imported HTML, script code and template markup have no execution path.

A structurally valid record can still contain an unsupported claim. Semantic checks must separately confirm identity, evidence, speaker and audience. State proposals need the existing acceptance, lineage and publication guards before mutation. The inventory documents the supplied O01, O02, O04, S01 and versioned schemas that inform these interfaces. No new state reducer, World Engine or Memory Engine behavior is introduced. [Source inventory](OBSIDIAN_PRESET_INVENTORY.md)

## Implementation sequence

| Increment | Deliverable and gate |
| --- | --- |
| 3.2 · Preset & Module Manager | Review inert imports, inspect orders, edit through immutable revisions and explicitly bind an exact revision. Verify stale-write refusal and preserved existing sessions. |
| 3.3 · Prompt Compiler & Activation | Resolve campaign/session scope, trusted slots, module precedence, required outputs and positions in a single frozen plan. Compare provider-independent snapshots and diagnostics. |
| 3.4 · Generation Protocols & Macros | Implement bounded per-generation macro evaluation and mode contracts. Verify real source ordering, Continue prefixes, impersonation and malformed input with offline fixtures. |
| 3.5 · OMP Parser & Native Rendering | Parse a bounded declared subset. Render typed blocks and preserve raw output. Keep structural validation, semantic claims and acceptance separate. |
| 3.6 · Model Profiles & Context Budget | Resolve explicit model and budget settings, account for required output and deterministic trimming, and verify safety before an offline mock dispatch. |
| 3.7 · Prompt Inspector Pro | Expose selected revision, scope, mode, activation decisions, order, token ledger and a local safe prompt view. Confirm preview and dispatch derive from the same plan. |
| 3.8 · Obsidian Import & Consolidation | Exercise import and migration end to end using the pinned source and reviewed subset. Publish compatibility limits and offline evidence. Any live comparison requires separate approval. |
