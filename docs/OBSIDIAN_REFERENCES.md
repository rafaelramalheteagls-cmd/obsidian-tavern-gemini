# Obsidian ecosystem evidence

**Verified locally · 2026-12-10.** Read-only inspection of available preset exports, Laboratory documentation, module metadata and selected test sources. No Laboratory setup, model requests, historical replay or personal SillyTavern access. Private prompt bodies, run archives, chat text, credentials and character assets are excluded from Tavern. These are observations about specific files, with no claim that any export is authoritative.

## Preset samples

The local Obsidian Preset directory listed no entries. Three usable Universal JSON exports were sampled elsewhere. Counts come from parsed definitions, enabled order references and regex arrays. Each file contained orders `100000` and `100001` with matching entry sequences and flags within that file. Enabled counts are before mode filtering. All three declare context 32,000, output 8,192 and 125 regex rules. These numbers describe preset settings, independent of actual model limits.

| Export and source | Prompts | Enabled per order | Enabled trackers | SHA-256 of original bytes |
| --- | ---: | ---: | --- | --- |
| 0.9.7 Character Authenticity, Laboratory | 146 | 80 | T01–T16 | `d7bb6485af73b0bc1f8c05e3592509e0986a476cbd655d2da754fa06eba2a565` |
| 0.9.9.2 Modular Refinement, Laboratory Desktop | 154 | 80 | T01–T16 | `3b7f251f02ac1513196aa7176489ca9ac4da14703ef408f1f17453f5e78b6687` |
| 0.9.9.7 Epistemic Integrity, local Downloads | 160 | 69 | T01, T02, T03, T13 | `4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3` |

**Observed protocol.** In 0.9.9.7 the ordered profile combines standard markers with reset, prose and agency controls, gameplay and style choices, reasoning guidance, a model adapter, tracker declarations, in-world document modules and final output contracts. Some entries have opaque IDs. The tracker family spans world, internal state, relationships, character status, inventory, quests, combat, skills, reputation, economy, timeline, party, continuity, factions, NPCs and events. The sixteen definitions do not imply sixteen required sections. World placement has opening and dual-position switches. Seventeen D modules describe presentation formats, independent of persistent state.

- `obs-profile-reset` and `obs-S00` precede dependent variable reads. The sampled vocabulary includes `setvar`, `getvar`, `trim`, `user` and `char`. A data-only importer can preserve all five while evaluating none. Reordering setters, or expanding a disabled setter, changes the contract.
- `obs-O01` is a narrative Nexus contract. `obs-X02` and `obs-S01` target Continue, where the prefix can already contain complete sections. `obs-X01` targets Impersonate at depth zero. Narrative lists include normal, swipe, regenerate and a group label. The upstream group dispatcher often sends normal. Pure out-of-character handling in the Laboratory resolver is a validation mode, separate from the upstream trigger vocabulary.
- The 0.9.7 order enables Universal and leaves DeepSeek, Gemma and Glistening Gem adapters disabled. The later sampled definitions expose the Universal adapter. In 0.9.9.7 lean reasoning is enabled and adaptive reasoning is disabled. Prompt preferences are independent of a provider's support for reasoning parameters. There is no model quality comparison in this review.
- The 0.9.9.7 display rules format structured sections. An experimental prompt-only Archive rule is disabled with minimum depth six. Its intent is to reduce older tracker material in prompt history. Treat archiving as a reversible projection. An omitted section in a projection is insufficient evidence that a fact ceased to exist.

## Laboratory references

| Read-only evidence | Observation | Design implication |
| --- | --- | --- |
| Laboratory `README.md`, `lab/scenarios.mjs`, `lab/scenario-check.mjs` | The documented smoke path checks preset persistence, reload and source hashes. The `danika` scenario links a card, persona and lorebook with five expected lore activations. It targets information boundaries, parallel scenes, agency and persona consistency. | Build an original two-speaker scenario with private knowledge, a shared fact and a separate lore activation assertion. Avoid bundling personal assets. |
| Laboratory `AGENTS.md`, `lab/rate-limit.test.mjs`, `lab/trackers.test.mjs` | Tests cover cross-process serialization, shared caps, Retry-After, empty success responses, resume, directional deltas, unreliable snapshots, unknown balances and compaction. The documented BeaverAI pacing differs for DeepSeek and GLM-Steam, with a separate scenario interval. | Preserve a single dispatch owner, per-attempt accounting and separate structural, semantic and transport evidence. Leave Lab-specific timing in its own configuration. |
| Desktop `ENGINE_INTEGRATION.md` opening update, `lab/modules.mjs`, `VALIDATOR_RELIABILITY.md` | The integration update describes a Node worker and SQLite reporting projection. Older material below it describes an earlier placeholder. Validator 2.0 uses stable IDs, effective order and mode. The reliability report attributes false disabled findings to renamed tracker labels in 0.9.9.2. | Treat historical design notes as versioned evidence. Require an effective order or prove equivalent contracts. Ambiguity means indeterminate. |
| Desktop `tests/revalidation.test.ts`, `tests/laboratory.test.ts`, `tests/resume-cooldown.test.ts` and `lab/rate-limit.test.mjs` | Regression cases cover renamed modules, remaining Continue obligations, World placement, preserved drafts, duplicate completion, stale work, cooldown after resume, null telemetry, secrets and archived evidence. | Keep attempt, draft, accepted turn, raw evidence and derived report distinct. Use explicit fixtures for interruption between Impersonate and narrative dispatch. |

**Evidence limit.** These tests and reports were read, not rerun. A prior Lab result cannot establish Tavern compatibility or reliability. No fixed source-control revision was established for these local workspaces. The hashes above pin only the preset samples.

## Proposed integration and missing inputs

Use an optional, versioned file exchange with a scenario ID, source hashes, effective module IDs, mode, seed, model capability fingerprint, attempt outcomes, selected revisions, usage provenance and validator version. Omit text and secrets by default. Tavern should be able to execute a synthetic scenario headlessly and export a sanitized result for an independent Laboratory importer. A future adapter could compare module activation, prompt block hashes, archive depth and tracker coverage across engines without sharing a database, runner or mutable data directory.

Still needed for comparative validation are a designated canonical preset release and evolution policy, approved redistributable fixtures and expected outputs, a versioned Laboratory exchange agreement, and authorized model-specific transcripts or test access if live behavior is to be measured. Existing local exports are useful evidence without conferring redistribution rights.
