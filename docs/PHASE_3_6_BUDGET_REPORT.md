# Phase 3.6 model profiles and context budget

Tavern now supports reusable, immutable model profile revisions independently of connection settings and narrative presets. The existing Prompt Engine estimates the projected request and applies an explicit context policy. The existing Provider Gateway retains the endpoint, credential binding, one-use review, cancellation and authorization checks.

## Architecture and precedence

The host stores an append-only revision list in `model-profiles.json` under the local data root. Saving requires the expected head and publishes an atomic replacement of the revision document. Connections can pin an exact revision. A session override creates a new immutable session configuration. Editing a profile head leaves its earlier bindings and attempts intact. Existing SQLite schema v5 stores model provenance in the existing attempt and configuration records.

A profile chooses an exact model, a scope, capabilities, token framing, compatibility policies and sampling defaults. DeepSeek, GLM, MiniMax, Mistral, Qwen and generic OpenAI-compatible templates share conservative configurable defaults. A family name supplies no model ID or verified capabilities. Verified local evidence is scoped to a local fixture with a note. Remote capabilities remain explicit configured assumptions.

| Precedence | Effective behavior |
| --- | --- |
| Provider constraints and model capabilities | Take the lower context and output caps and honor the connection input ceiling. Streaming requires both layers to permit it. The exact model and scope must match the selected connection or local gateway. |
| Explicit session overrides | The session can pin a revision and set output, temperature, a budget policy and a preset opt-in. An override remains subject to both safety layers and the sampling allowlists. |
| Explicit connection settings | The connection controls the destination, credential, adapter policies and allowed sampling. Its output limit is the default remote reservation. Its explicit sampling values take precedence over defaults. |
| Model profile defaults | Fill allowed unset values. Provider-specific defaults apply only to the exact scoped connection, ahead of the general model defaults. |
| Preset values | With explicit session opt-in, eligible values fill remaining unset defaults. Supported parameter intersection and range validation still apply. Importing or binding an Obsidian preset alone never changes a connection. |

The Inspector lists effective values and their sources and warnings. Prepared attempts pin the exact model revision, effective values, selected context, compatibility policy and compilation fingerprint. The approved remote body hash covers the actual projected messages and parameters. A stale review, changed session configuration or changed connection fails the existing checks. No automatic route or model fallback is introduced.

## Projection and estimation

Ordered messages retain their canonical roles by default. A profile can explicitly map system instructions to developer messages, reject intermediate system messages or reject consecutive messages with the same role. The opt-in join policy combines adjacent same-role messages with one blank line while preserving text order. A join that touches the locked Continue prefix or current user message blocks dispatch. Unsupported required roles, disallowed Continue and unverified prefill likewise block. The Inspector shows wire roles and indexed transformations. No role policy removes required instructions.

The fallback estimates content at one token per three UTF-8 bytes, rounded up per message, with four estimated tokens per message and three for request priming. Conservative framing uses eight and six. A host can register a local content tokenizer for exact model identifiers. Missing or mismatched strategies keep the labeled UTF-8 estimate. No tokenizer downloads or executable tokenizer paths are exposed in Settings. Framing remains estimated for host-registered tokenizers too.

The ledger separates raw and expanded template estimates, compiled and projected message estimates, protocol, narrative modules, character, persona, lorebook, state, history, and framing. It shows the input ceiling, safety margin, output reservation, any separate reasoning reservation, remaining capacity, exclusions and per-item removal costs. Reasoning already counted within the output is reserved once. Unknown accounting is disclosed and uses the configured reserve when present. Provider-reported input, output and reasoning usage remain separate from estimates and from visible model content.

## Context policies and narrative safety

| Policy | Behavior |
| --- | --- |
| Strict | Preserve the complete eligible context. Block overflow. Bound conversations keep their previous strict behavior by default. Unbound conversations without a model profile keep their existing legacy allocation. |
| History Priority | Remove whole oldest eligible user-and-response units. Protect the configured minimum recent turns, current user message, opening prelude and locked Continue prefix. |
| Adaptive Budget | Visit only selected optional categories in the configured order. Honor the same history protection. In bound presets, optional modules require owner designation and must be literal, nonstructural definitions without dependencies. Imported unknown metadata has no effect on eligibility. |

Required OMP contracts, tracker declarations, immutable narrative provenance and the Continue nudge stay in the prompt. History exclusions never edit persisted messages. Alternative and Regenerate compile from the existing pre-response base. A saved swipe changes the selected revision without a request. Impersonate keeps the existing player-only projection and draft lifecycle. No summarization, automatic memory or state mutation is part of the allocator.

## Actual-source budget measurements

The audit uses both original order scopes, `100000` and `100001`, and both strategies from the supplied Obsidian v0.9.9.7 reference. Capacities are 8,192, 16,384, 32,000, 65,536 and 131,072. Output reservations are 512, 1,024, 2,048, 4,096 and 8,192. The matrix contains 2,700 results across 0, 16 and 96 prior synthetic turns, Normal, Continue and Impersonate, and all three budget policies. The audit performed zero dispatches. [All rows and projection variants](evidence/phase-3/3.6/BUDGET_MATRIX.json)

| Prior turns | Normal | Continue, Compatibility / Native | Impersonate |
| --- | ---: | ---: | ---: |
| 0 | 13,465 | 13,272 / 13,271 | 765 |
| 16 | 17,360 | 17,167 / 17,166 | 4,660 |
| 96 | 36,880 | 36,687 / 36,686 | 24,180 |

These are the complete-context estimates with the standard fallback and unchanged wire ordering. Compatibility reproduces Phase 3.4's 13,465, 13,272 and 765 baseline. Native Continue uses a supported interrupted prefix with no terminal punctuation or added Compatibility space, reducing the estimate by one. Both scopes give the same estimates. Impersonate's estimate grows with eligible history while its selected player-only instructions stay compact.

| Strict capacity | Blocked of 15 at 0 turns | Blocked of 15 at 16 turns | Blocked of 15 at 96 turns |
| --- | ---: | ---: | ---: |
| 8,192 | 11 | 12 | 15 |
| 16,384 | 4 | 10 | 15 |
| 32,000 | 0 | 0 | 11 |
| 65,536 | 0 | 0 | 0 |
| 131,072 | 0 | 0 | 0 |

These blocked counts apply per strategy and scope. Each cell includes the five output reserves in each of the three modes. Across the full matrix, Strict blocked 312 of 900, History Priority 180 of 900 and Adaptive 180 of 900. The large capacities show local estimator outcomes only.

At 32,000 context, 1,024 output and 96 prior turns in Normal, Strict estimates 36,880 input and exceeds its available input by 6,032 tokens. History Priority removes 25 whole turns and estimates 30,789. Adaptive removes the same turns plus one optional lore message and estimates 30,778. Both keep all 6,651 estimated mandatory protocol content tokens. These example removal orders and category costs appear in the fixture.

With the short Normal workload, explicitly joining same-role messages changes 55 messages to 3 and estimates 13,273 projected tokens, compared with 13,465 before projection. Conservative framing with identical messages raises the estimate to 13,688. These shifts reflect framing and separators under the estimator. They do not establish provider tokenizer savings or provider role compatibility.

## Verification and review boundaries

| Check | Exact result |
| --- | --- |
| TypeScript and package boundaries | Passed |
| Vitest | 207 passed in 28 files in 7.89 s, zero failures or skips |
| Playwright | 17 passed in 1.4 minutes, one Chrome worker, zero failures or skips |
| Production build | 138 modules in 254 ms, 499.99 kB main JavaScript chunk, no size warning |
| Reference matrix | 2,700 rows plus eight projection probes, reproduced byte-for-byte |
| Visual evidence | 12 actual captures, eight desktop and four mobile |
| External inference, discovery and tokenizer downloads | 0 |

The tests verify exact boundaries, conservative overhead, local tokenizer matching, context ordering, immutable revisions, parameter omission, history allocation, unsupported wire shapes, request equivalence, stale artifacts, OMP and legacy chat. [Exact commands and results](evidence/phase-3/3.6/TEST_RESULTS.md) · [Capture index](evidence/phase-3/3.6/INDEX.md)

Configured limits and developer-role behavior still require provider-specific evidence. Tavern has no bundled verified model tokenizer or verified prefill transport. The host exposes a tokenizer registration port for local integrations. A bound Adaptive module requires explicit owner designation and the verified structural exclusions. Actual state and audience semantics remain in the World and Memory scope. The model settings pane records connection-level caps and session choices, while the Inspector shows the effective plan for the selected operation.

## Preserved review backlog

- Keep the unified OMP presentation. Consider an optional immersive diegetic style during Phase 3.8.
- Improve diagnostics for mismatched Node installations before distribution.
- Keep semantic OMP validation, state reducers and audience enforcement in the World and Memory phases.
- Keep the full Prompt Inspector Pro redesign in Phase 3.7.

## Local commit history

- `a72c024` recorded the approved Phase 3.5 implementation evidence.
- `d0e81ff` implements Phase 3.6 model profiles, projection and budgeting.
- The local commit titled “Record Phase 3.6 budget verification and review evidence” records this report and its review artifacts.
