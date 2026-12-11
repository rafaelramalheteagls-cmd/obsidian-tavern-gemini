# Native prompt engine

**Proposal.** A headless compiler transforms frozen story inputs into an ordered Chat Completion plan and a local explanation of each inclusion, omission and cost. Provider adapters own wire syntax. The [upstream audit](UPSTREAM_AUDIT.md) records where compatibility behavior still needs measurement.

## Inputs and outputs

A compilation pins the engine policy version, preset and selected order, mode, group context, actor and persona revisions, branch epoch, allowed history path, continuation prefix if any, world and memory projections, lore results, locale for generated instructions, token counter identity, capability snapshot, clock and seed. Inputs must exclude credentials and unrelated branches. Repeatable inputs produce identical roles, text, decisions and digest. Network calls and global mutations are forbidden.

A module definition has a stable ID and revision, kind (literal, derived marker, control or declaration), role, template or resolver ID, allowed triggers, placement, depth, order, priority, dependencies, override policy, requirement level and provenance. Each order references module IDs and enabled flags. Treat display names as editable labels. Separate a module's **position** from its **retention priority**. Validate duplicate IDs, cycles, missing required markers and conflicting placement controls before compilation.

Return ordered messages with role, optional name, text and block references, selected capability requirements, budget breakdown, warnings, trace and digest. Trace each block by ID, source revision, trigger decision, depth anchor, cost, placement and removal reason. Provide content inspection only as a deliberate local action. Ordinary logs contain no prompt text.

## Deterministic stages

1. **Resolve effective intent.** Normal includes the sent user revision. Regenerate and a generated swipe stop at the replaced turn's parent. Existing swipe selection bypasses compilation. Continue locks the original prefix and chooses a supported nudge or prefill policy. Impersonate targets the persona and returns a draft. Group is a context flag with an explicit speaker and effective trigger. Unsupported quiet or custom intents fail visibly.
2. **Freeze the view.** Character projects definitions, greeting, scenario, approved overrides and persona. Chat supplies visible canonical history. World filters facts by audience. Memory verifies lineage before ranking. Apply approved prompt-only history transforms to copies, with a documented depth basis. Decide explicitly whether transformed text participates in a lore profile. No display markup enters history.
3. **Scan lore.** Use the bounded process below. Resolve eligible outlets once. Character definitions used during scanning cannot depend on later outlets. Hold any proposed timer changes with the candidate.
4. **Resolve modules.** Select order by explicit scope and preset revision. A unique exact order wins. Otherwise allow a documented profile default or equivalent orders only. Ambiguity blocks behavioral compilation. Apply enabled flags and mode filters before evaluating declarations. Preserve an empty anchor when required. Card overrides require a permitted slot and explicit trust. An unresolved required dependency is an error.
5. **Expand locally.** Evaluate approved declarations in effective order in a fresh per-compilation scope, then materialize eligible blocks using their captured values. Resolve literal and marker content with bounded parsing. Only source templates are parsed. Substituted user text is data. Reject cycles, unknown required operations and writes outside the temporary scope. Imported variable behavior stays disabled until its semantics are validated.
6. **Place and budget.** Resolve marker slots, examples, optional named outlets, depth injections and controls. Freeze atomic units, then fit by priority and recalculate placements and provider overhead after trimming. Never evaluate a stateful declaration twice during fitting. Reject a plan that loses a required anchor or exceeds capacity.
7. **Finalize.** Emit canonical messages and trace. The gateway checks role and parameter legality and recounts its actual provider projection before network dispatch. If a transformation changes required semantics or exceeds the limit, stop with an actionable error. A preview and a dispatch from the same inputs must have the same plan digest.

## Ordering and safe expansion

**Native policy v1, proposed.** Relative entries follow their selected sequence. Absolute depth counts eligible history messages from newest, excluding injections. Depth zero follows the newest, depth one precedes it. Preserve a locked Continue prefix exactly once in its approved location. A depth beyond retained history anchors at the oldest boundary with a warning unless strict placement was required. At one boundary sort by ascending order, then effective module sequence, then stable ID. Preserve roles and avoid implicit merging. Keep terminal controls after history except when a required assistant prefill must be last.

Example with eligible history `U1, A1, U2` and injections `X` at one and `Y` at zero yields `U1, A1, X, U2, Y` before terminal controls. Removing U1 preserves both anchors. A compatibility policy must separately test same-role grouping, tie order, Continue depth and extension priority. Do not overwrite native defaults with an unverified approximation.

Start with an allowlist of literal identity substitutions and explicit escaping. Bound template bytes, nesting, output size and evaluation steps. Freeze clock and seeded choices when supported. Disallow shell, filesystem, network, arbitrary code, slash commands and unbounded regex. Unknown optional syntax round-trips inertly with diagnostics. Unsupported active behavior blocks a claim of equivalent execution. Render-only regex, prompt transformations and canonical edits are separate permissions.

## Lore and memory collaboration

**Lore engine proposal.** Identify entries by book revision plus source UID. Resolve explicit global, character, chat and persona associations. Scan the allowed recent window and approved auxiliary fields. Evaluate disabled status, trigger, actor restrictions, delay, cooldown, sticky state, constant or primary match, secondary any/all/negative logic, case and word policy. Score inclusion groups, resolve ties deterministically and record seeded probability outcomes once per entry per attempt. A rule that cannot be evaluated safely remains inactive with a reason.

Admit candidates under a separate lore cap and global ceiling. Only admitted, recursion-eligible content feeds the next pass. Track visited identities and failed rolls. Distinguish a source that cannot propagate from a target that cannot be recursively activated. Bound passes, eligible entries, input size, regex work and tokens. End at a fixed point, exhaustion or a recorded limit. Delayed levels and minimum-depth expansion require explicit profile support. Keep before/after, example, note, role/depth and outlet placements distinct. Unknown placement is a diagnostic. A named outlet is consumed only at a supported marker. Commit timers for effective included entries only on accepted narrative turns.

**Memory engine proposal.** Begin with explicit pinned facts and deterministic recency, then add bounded summaries with source spans. Prefer authoritative current facts to conflicting inferred memories. Deduplicate by evidence and fact identity. Rank only eligible results, break score ties by stable ID and report omission reasons. Semantic retrieval is deferred. Follow [lineage and invalidation rules](DATA_MODEL.md) even for cached or externally indexed results.

## Budget worked example

Let the context limit be the lesser of the configured and verified model windows. Reserve completion capacity including any provider-counted reasoning allowance, wrapper cost and an estimation margin. Subtract mandatory blocks before optional material. Use exact counts when available and record tokenizer, version and uncertainty for estimates.

| Allocation | Tokens |
| --- | ---: |
| Window | 8,192 |
| Output reservation | −1,024 |
| Wrappers and safety margin | −256 |
| Mandatory instructions, current turn and controls | −1,400 |
| Remaining for optional material | 5,512 |
| Admitted lore, memory and examples | −1,200 |
| Available history | 4,312 |

Admit recent complete turns as a contiguous suffix. Keep tool/result groups and multi-part examples indivisible. Remove lowest-priority optional units first, resolving ties by stable policy and preserving recent continuity. Recount the final serialization, including names and separators. Exact fit is allowed under native policy. An unfit mandatory prefix, unknown context without an approved bound, or an indivisible required turn too large returns a budget error before dispatch. Never silently shorten a user's current input. Provider-reported usage is subsequent evidence, separate from this estimate.
