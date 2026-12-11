# Phase 3.5 OMP parser and native rendering

Tavern renders 16 Obsidian Markup Protocol tracker schemas and 17 diegetic interfaces for replies generated under the verified Obsidian v0.9.9.7 contract. The original visible reply remains available in Raw response and Copy response. All structured content is read-only.

## Source and frozen contracts

The audit used the supplied 500,337-byte Obsidian reference with SHA-256 `4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3`. The tests compare every registry field against the exact source templates, including the Internal States wrapper, individual minds and both World State placements. They compile both reference order scopes in Native and Compatibility modes with all 33 schemas enabled in a synthetic review revision. The original source and its regex metadata were preserved. Tavern executes zero imported presentation scripts. [Source inventory](OBSIDIAN_PRESET_INVENTORY.md)

The bound compiler fingerprints a versioned OMP contract with the ordinary message plan and saves it in immutable attempt provenance. It captures the exact preset revision, selected categories, output mode and World End policy. History and alternative navigation read the selected revision's own attempt. For Phase 3.4 fresh replies, Tavern can reconstruct the reviewed interpretation from the exact historical binding. Phase 3.4 Continue and resumed replies without a known boundary remain raw. Unbound replies and non-OMP presets retain the ordinary narrative presentation. The SQLite schema stays at v5.

## Parser and structural rules

| Area | Verified behavior |
| --- | --- |
| Record syntax | Standalone delimiters, exact ordered English field keys, one value per line, case-sensitive names and UTF-16 spans into the original response. CRLF and Unicode are preserved. |
| Tracker semantics | O04 empty footer categories accept a single State of None, Unknown or Inactive. T02 wraps complete repeated minds or uses the single State form. T10 recognizes the standalone unknown-wallet form. T05 preserves optional Category and Rarity and recognizes their verified Notes prefixes. Repeated records preserve their order and known duplicate identities are reported. |
| Source order | O01 verifies opening World State placement, one applicable Nexus after the scene, enabled footer categories in T02–T16 order, applicable closing World State and terminal content. The World End policy is off, required or adaptive. |
| Diegetic output | O02 uses the source schema for each inline object. Consecutive quest notices are grouped, and schedule entries, system options and group transcripts can be presented as lists. Narrative position is preserved. |
| Malformed output | Diagnostics identify missing or unexpected closures, malformed delimiters, unexpected nesting, duplicate wrappers, duplicate singleton forms, field and value errors, category enablement, missing or misordered footer content, unknown OMP tags and text after the terminal block. Diagnostic messages and raw inspection expose the damaged text without repairing it. |
| Conditional output | A plain reply can be pure OOC. A reply with structured roleplay content checks the configured sequence. When World End is adaptive, a structural pass leaves the actual change in world facts unresolved. |

The parser consumes each committed line once and keeps at most one unfinished line and a split Unicode surrogate between chunks. It uses bounded stacks and byte, length and count limits. Defaults are 128 KiB UTF-8, nesting depth 3, 4,096 UTF-16 code units per field value, 256 tagged structures and 64 diagnostics. Complete parsing uses the same implementation as incremental parsing. A rendering projection derives from parsed spans and display preferences. Raw text, parsed fields, structural diagnostics and potential future state proposals retain distinct contracts.

## Streaming, Continue and recovery

Narrative appears as text while a partially received OMP block shows a receiving indicator. The original response can be inspected during streaming. Only visible provider-text events enter the parser. Once generation ends, the saved revision is parsed by the same versioned interpreter.

S01 distinguishes an interrupted narrative, a partial field, a partial tag, an open record, an open Nexus, a missing footer, a complete structured footer and an ambiguous or malformed cutoff. Native Continue preserves the locked prefix byte for byte and relies on the model to supply the exact suffix, including any required whitespace. It skips the Phase 3.4 automatic space for the verified OMP path. Compatibility Mode retains the verified source separator. An incompatible structural contract, malformed prefix or complete footer blocks Native Continue. The UI explains the block and offers the existing Regenerate and New alternative actions. A complete footer is a structural observation. It supplies no judgment about where the story should end.

Existing cancellation, stale guards, candidate review, explicit partial acceptance, abandonment and saved swipe selection remain in effect. A selected alternative renders its own raw text and contract. The verified legacy Relationship Name and owner-less Inventory shapes may be completed when the record started in the locked prefix. A fresh reply uses the current source fields. For Compatibility Continue, raw inspection shows the exact accepted revision, including the established separator between its preserved prefix and provider suffix.

## Rendering and security

- All T01–T16 tracker types render through expandable panels. Repeated records, compact tables, mobile record lists, resource meters and empty states use their parsed fields. Nexus groups the enabled footer categories.
- All D01–D17 interfaces render as original React components with readable text, scoped formatting and the established dark/copper theme. Fictional system options, terminal commands, purchases and transcripts remain text. The security fixture places script-like text and a spend marker in a terminal. The browser creates no script element or executable control, and the coin balance remains 10.
- Appearance preferences persist native rendering, raw inspection defaults, Nexus expansion, visibility for each tracker and panel density. EN and PT-BR localize controls, names, field labels and diagnostics. Synthetic model values remain in their original language. Presentation controls do not change compile activation or authorization.
- OMP-bound narrative acceptance bypasses the legacy demo spend action notation. Structured output never publishes inventory, relationship, economy, quest or memory claims. Impersonate stays an editable draft without OMP interpretation or narrative publication. Cancelled, stale and discarded results cannot affect the active branch.
- No live inference, discovery, credential access, imported script evaluation or external action is needed to reproduce the review. The browser validates local-only traffic and uses fresh synthetic storage.

## Verification and performance

| Check | Exact result |
| --- | --- |
| TypeScript and package boundaries | Passed |
| Vitest | 196 passed in 26 files in 7.53 s, zero failures or skips |
| Playwright | 16 passed in 51.8 s, one Chrome worker, zero failures or skips |
| Build | 134 modules in 402 ms, main entry 486.80 kB and 145.56 kB gzip, no chunk warning |
| Split bundles | OMP UI 8.97 kB and Engine route 43.34 kB before gzip |
| Parser sample | 31,646 UTF-8 bytes, 300 runs after 50 warm-ups. Mean 0.185 ms complete and 0.739 ms in 23-code-unit chunks. Final parse objects matched. |
| Visual captures | 27 actual screenshots, including 20 desktop and 7 mobile |
| External inference requests | 0 |

The Phase 3.4 entry was 503.40 kB. The Engine route and OMP rendering UI load on demand with the core parser available to the chat stream. The parser sample measures one synthetic workload and excludes browser rendering and network time. All 154 prior Vitest and 15 prior Playwright cases remain present. [Commands and exact results](evidence/phase-3/3.5/TEST_RESULTS.md) · [Visual evidence and reproduction](evidence/phase-3/3.5/INDEX.md)

## Known limitations and later responsibilities

- O04 evidence recovery, carry-forward, role ownership, audience, causal attribution and numeric changes that depend on earlier state require semantic review. A valid field or matched identity does not establish a true world fact. Adaptive World State and pure OOC remain explicitly conditional.
- O02's decision to show an interface, or to treat two nearby quest notices as part of one board, can depend on scene context. The renderer groups consecutively emitted notices. It does not infer object ownership, delivery or actions.
- Unknown interfaces, extra fields and malformed structures remain inspectable. The parser never tries to repair them by generating another response. Native Continue requests an exact suffix and leaves ambiguous prose cutoffs to the user.
- The World Engine still needs evidence-based reducers, revision-aware state proposal acceptance, conflict and identity handling and publication through the existing guard. The Memory Engine still needs scoped retrieval, evidence reconciliation and audience enforcement across accepted lineage.
- Model profile and budget work remains in Phase 3.6. Prompt Inspector Pro remains in Phase 3.7.

## Local commit history

- `07c6e18` recorded the accepted Phase 3.4 evidence.
- `f9999b9` implemented the parser, frozen OMP contracts, native rendering and offline regressions.
- The local commit titled “Record Phase 3.5 verification and review evidence” records this report, the evidence index and the actual screenshots.
