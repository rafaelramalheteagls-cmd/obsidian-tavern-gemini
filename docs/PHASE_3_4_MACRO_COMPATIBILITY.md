# Phase 3.4 macro and generation compatibility

The supplied Obsidian v0.9.9.7 preset compiles through Tavern’s reviewed flat macro subset in both strategies. At the tested 32,000-token context limit, it fits all tested operations with 1,024 or 8,192 output tokens reserved. At 8,192 context tokens, only the tested Impersonate prompt fits. This is offline compiler evidence. The original reference received zero provider requests.

Reference SHA-256 `4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3`. The complete reference stays local. The audit output includes IDs, counts, effective contracts, stable hashes and synthetic emitted messages. [Source inventory](OBSIDIAN_PRESET_INVENTORY.md) · [Sanitized fixtures](evidence/phase-3/3.4/PROTOCOL_FIXTURES.json)

## Verified macro subset

| Macro | Verified behavior |
| --- | --- |
| `setvar::name::value` | Assigns a literal value in the current compilation and emits no text. A later assignment replaces it, including an explicit empty assignment. The name is trimmed. Value whitespace and Unicode survive. |
| `getvar::name` | Reads the current value. An undefined variable produces empty text and an explicit undefined-read event. Whitespace-only strings keep their bytes. Finite numeric values use the pinned legacy getter’s number-to-string normalization. |
| `trim` | Removes the token and adjacent LF/CRLF sequences. Ordinary spaces and tabs remain, and identity substitutions happen afterward. |
| `user`, `char` | Substitute the pinned player or character display name as inert text. A session with an explicit absence of persona uses a neutral player label. |

The audited definitions contain 202 assignments, 173 reads and 54 trim markers. Including the external mode prompts adds up to three user and two character references. The source contains no nested calls. The supported parser accepts flat adjacent expressions and literal text around them. Nested expressions, malformed delimiters, invalid keys, unverified macros, nonfinite numeric reads and unsupported external controls yield diagnostics. The experimental upstream macro engine and nested semantics remain outside this verified subset. [Pinned variable macro registry](https://github.com/SillyTavern/SillyTavern/blob/82b64a45c34facbc98ff4b9f33c067d3ccab6a17/public/scripts/variables.js#L20-L45) · [Pinned macro pass ordering](https://github.com/SillyTavern/SillyTavern/blob/82b64a45c34facbc98ff4b9f33c067d3ccab6a17/public/scripts/variables.js#L222-L233) · [Pinned trim and identity substitution](https://github.com/SillyTavern/SillyTavern/blob/82b64a45c34facbc98ff4b9f33c067d3ccab6a17/public/scripts/macros.js#L568-L651)

## Evaluation and containment

Compatibility uses the saved scope’s enabled rows and source trigger aliases. Native resolves verified priority and dependency rules first. In either strategy, every remaining template evaluates once in selected scope order. Within a template, assignments run before reads, then trim and identity substitution. Definition index, evaluation index and final position are recorded separately. Moving a depth module changes placement without relocating its declaration pass. A module with only macro effects produces a trace entry with no message position. [Pinned prompt collection](https://github.com/SillyTavern/SillyTavern/blob/82b64a45c34facbc98ff4b9f33c067d3ccab6a17/public/scripts/PromptManager.js#L1378-L1412)

Each compile owns a fresh map. Only enabled selected template text and recognized external prompt fields reach the parser. The latter accept literal text, trim and identity substitutions. History, character and persona fields, lore, memories and substituted names are never parsed as templates. Limits are 128 KiB per input or expanded template, 1 MiB aggregate source and output, 8,192 operations, 256 variables and flat syntax. Events include token type, template offset, sequence and write/read outcome. Variable values are omitted. Prompt-changing regex stays blocked. The actual source’s 120 enabled regex rules are Markdown-only and remain inactive. HTML is displayed as text.

## Generation protocols

- **Fresh modes.** O01, O02 and O04 remain in their audited relative slots. S00 and active tracker declarations run before O01. The Native conflict probe verified Adaptive over Lean, Concise over Balanced, explicit creativity over Balanced and Opening + End over Opening Only. Disabling T01 removed both World blocks in a fresh environment. Diegetic modules remain source-controlled instructions. Pure OOC and mixed OOC/roleplay instructions remain in O01, with the original turn text passed through. Tavern performs no automatic intent classification.
- **Continue.** S01 and X02 stay active and fresh O01 is absent. The literal source nudge follows the locked prefix once in a reserved tail pair. The verified postfix applies when the accepted prefix has no final ASCII space. Tavern keeps the accepted bytes unchanged and joins the separator to the new suffix for publishing and streaming. Cancellation preserves the earlier reply. Provider prefill stays blocked because the Gateway has no verified prefill capability. Interrupted narrative, a partial field, an open tracker and a completed-looking reply are retained as opaque text. Their structural recovery and completion classification require the Phase 3.5 parser. [Pinned nudge placement](https://github.com/SillyTavern/SillyTavern/blob/82b64a45c34facbc98ff4b9f33c067d3ccab6a17/public/scripts/openai.js#L855-L876) · [Pinned prefill branch](https://github.com/SillyTavern/SillyTavern/blob/82b64a45c34facbc98ff4b9f33c067d3ccab6a17/public/scripts/openai.js#L1238-L1248) · [Pinned postfix](https://github.com/SillyTavern/SillyTavern/blob/82b64a45c34facbc98ff4b9f33c067d3ccab6a17/public/script.js#L4589-L4595) · [Pinned continuation accumulation](https://github.com/SillyTavern/SillyTavern/blob/82b64a45c34facbc98ff4b9f33c067d3ccab6a17/public/script.js#L5078-L5081)
- **Impersonate.** The eleven active reference entries emit five messages in the audit fixture. The Main instruction follows the active mode, and the player persona and accepted user history supply context. X01 and the external impersonation prompt name the player and restrict output to their voluntary action or spoken words. Six supplemental NPC and world markers are suppressed and the empty Jailbreak emits nothing. No tracker declarations, diegetic schemas or fresh output contracts are emitted. The Chat Engine retains the result as a draft. Historical prose still has its original visibility. Full epistemic filtering requires later audience and memory work. [Pinned impersonation prompt preparation](https://github.com/SillyTavern/SillyTavern/blob/82b64a45c34facbc98ff4b9f33c067d3ccab6a17/public/scripts/openai.js#L1283-L1289)

## Reference budget matrix

Both scope IDs `100000` and `100001` produced the same counts in Compatibility and Native on the unedited source. Their fingerprints retain scope and strategy. Group refers to the headless group trigger. No new multi-speaker orchestration was introduced.

| Operation | Active | Macro-only | Evaluations | Emitted messages at 32,000 | Estimated input | 8,192 context, 512 or 1,024 output | 32,000 context, 1,024 or 8,192 output |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Normal, Regenerate, generated Alternative and group | 66 | 6 | 203 | 55 | 13,465 | Blocked | Eligible |
| Continue | 66 | 6 | 202 | 57 | 13,272 | Blocked | Eligible |
| Impersonate | 11 | 0 | 3 | 5 | 765 | Eligible | Eligible |

The 128-token safety margin applies in every case. The fixture includes one synthetic user turn and a supplied prefix for Continue. The compiler estimates expanded text and message overhead before dispatch and preserves required blocks. Imported context, output and sampling values do not change the provider profile. An eligibility result confirms Tavern compilation and configured budget only. Same-role merging, mixed-role ordering and provider prefill parity remain unverified. Structured OMP decoding, recovery, validation and state mutation belong to Phase 3.5 and later work.

## Phase 3.7 visual backlog

- Wider desktop Inspector and a fullscreen option.
- Compact fingerprints with copy controls.
- Friendly module names alongside identifiers.
- Grouped diagnostics.
- Improved mobile inspection.
- Review Brazilian Portuguese translations for module-related diagnostics.

[Exact test results](evidence/phase-3/3.4/TEST_RESULTS.md) · [Actual screenshots](evidence/phase-3/3.4/INDEX.md)
