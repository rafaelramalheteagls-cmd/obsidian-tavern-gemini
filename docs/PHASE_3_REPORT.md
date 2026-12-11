# Obsidian Tavern · Phase 3 report

Phase 3 provides immutable presets and session bindings, deterministic compilation of the verified Obsidian subset, bounded OMP rendering, reusable model profiles and Prompt Inspector Pro. The final review covers offline operation. The proposed owner session remains pending.

## Implementation and architecture

Preset heads and immutable revisions use the existing host SQLite aggregate. Campaigns and sessions hold exact preset revision, order and strategy pins. Existing sessions retain their prior selections and attempts preserve the configuration originally used. Model profiles remain host-side revisioned documents. The Prompt Engine freezes and budgets the selected sources. The Gateway projects the provider message and parameter shapes, and the Chat Engine retains its acceptance, branch head and epoch checks.

The application compiles verified flat source macros in a fresh scope per attempt. It supports literal assignments and reads, trim around line boundaries and inert player/character substitutions. Unknown, malformed, nested or prompt-affecting unsupported behavior is rejected or surfaced as a diagnostic. Inspector macro records contain operation metadata, with values omitted. [Macro contract](PHASE_3_4_MACRO_COMPATIBILITY.md)

The OMP parser covers 16 tracker schemas and 17 diegetic schemas in the reviewed version. It retains original visible text, parsed spans and structural diagnostics. Unified and Immersive apply different CSS to the same records. Native Continue guards the actual cutoff, alternates remain immutable and Impersonate stays local to the composer. Some OMP requirements depend on scene intent. World State and Nexus are presentation. Persistent World rules and memory extraction, retention and retrieval remain future work. [OMP report](PHASE_3_5_OMP_REPORT.md)

Local model revisions expose scope, capacities, supported roles and settings, safety margin and token policy. Strict, History Priority and Adaptive Budget use the existing planner and protect required instructions and current-operation context. The Inspector exposes exact retained projected messages, safe parameters, source provenance, activation, budgets, diagnostics and contracts. Offline comparison uses a frozen branch. Safe export is bounded and metadata-only. Historical exact content follows in-memory availability. [Model and budget report](PHASE_3_6_BUDGET_REPORT.md) · [Inspector report](PHASE_3_7_INSPECTOR_REPORT.md)

## Acceptance gates

**Live** identifies gates with a separate provider-dependent follow-up. The result column describes the Phase 3 offline scope.

| Gate | Result | Exact evidence | Limitation and remaining dependency | Live |
| --- | --- | --- | --- | --- |
| AC3.01 Reference import and source preservation | Pass | Actual SHA-256, source-tree equality, 160 definitions, 20 separators, two orders, 125 inert regex entries in `consolidation.spec.ts`. | Owner supplies the original file locally. The verified dialect is Obsidian v0.9.9.7. | No |
| AC3.02 Native categories and module management | Pass | `engine.spec.ts` and captures 03–05 exercise shared draft, categories, editing and expanded content. | Quick Configuration covers identified source modules. | No |
| AC3.03 Immutable revisions and historical bindings | Pass | Actual-source revision 1 remains equal after save of revision 2. Campaign then session bindings are separate in captures 06–07. | Owners explicitly update existing session revisions. | No |
| AC3.04 Deterministic activation and conflicts | Pass | Phase 3.4 protocol fixtures assert conflict winners, evaluated triggers and scope ordering. Comparison repeats the guarded application path for both actual scopes. | Scene-dependent choices remain source instructions. | No |
| AC3.05 Reproducible compilation | Pass | Preview/dispatch and model tests check hashes, effective roles and selected plans. The consolidation fixture checks a stable appearance-independent preview. | Estimates are local and exact provider token counts can differ. | No |
| AC3.06 Trigger, role and placement semantics | Pass | Phase 3.3 and 3.4 audits and the actual scope comparison cover reviewed trigger aliases, depth and roles. | Mixed-role upstream ties, provider prefill and route-specific role restrictions remain unverified. | Yes, for route behavior |
| AC3.07 Impersonate isolation | Pass | Both source-order comparisons report no OMP contract for Impersonate. Mock generation appears in the composer. | Actual model instruction adherence remains open. | Yes |
| AC3.08 Continue and prefix integrity | Pass | Actual-reference Native stream, unchanged raw prefix, saved swipe and retained-partial recovery test. | Complete and ambiguous cutoffs have distinct guards. Provider generation of an eligible suffix needs owner observation. | Yes |
| AC3.09 All 16 tracker schemas | Pass | Parser and browser OMP fixtures render the v1 registry and exercise diagnostic and raw fallback. | Model claims still require semantic verification. | Yes, for model adherence |
| AC3.10 All 17 diegetic interfaces | Pass | D01–D17 captures with the verified registry and inert terminal content assertions. | Live content selection and adherence are model dependent. | Yes |
| AC3.11 Exact raw response and diagnostics | Pass | OMP parser span and limit tests, raw display and appearance invariance, historical structural diagnostics. | Exact historical request artifacts depend on cache availability. | No |
| AC3.12 Context and output budget protection | Pass | Phase 3.6 2,700-row audit, model budget tests and actual-reference 32k/4,096 mock profile. | Actual allowable context, output and tokenizer require owner and provider verification. | Yes, for route limits |
| AC3.13 Inspector provenance and projected messages | Pass | Real Inspector overview, projected and safe export paths, retained attempt and population tests. | Durable history stores bounded provenance. | No |
| AC3.14 Offline Compatibility and Native comparison | Pass | Ten actual reference app comparisons plus prior controlled divergences. | No full upstream parity claim. | No |
| AC3.15 Previous regressions preserved | Pass | Serial full runs passed 216 Vitest and 19 Playwright cases. All 214 and 18 previous cases remain. | Offline fixtures do not measure operational provider failure rates. | No |
| AC3.16 Actual visual evidence | Pass | 37 Chrome captures at 1920 × 1080 and 390 × 844 with fictional roleplay content. | Device/browser combinations outside the review viewports remain open. | No |

## Security and performance

Reference assets, unknown metadata and display text remain inert. Preview and comparison are local, and neither creates or dispatches a generation. The application keeps credentials host-side, and supported safe export omits content and private reasoning. Test browser traffic is limited to its own Tavern origin, with existing transport regressions using loopback only. The owner practice root was prepared without a live connection or authorization.

Phase 3.8 added CSS-only presentation and small comparison projections on the existing lazy-loaded workspace. Production build measurements are recorded in the verification evidence. The earlier audit measured 36,880 tokens for one 96-turn Strict Normal plan at 32k, 30,789 for History Priority and 30,778 for Adaptive. No new persistence benchmark was run. Incremental persistence, indexed ancestry and virtualized history remain in the existing performance backlog. [Budget measurements](PHASE_3_6_BUDGET_REPORT.md) · [Performance backlog](PHASE_1_3_FOLLOWUP_BACKLOG.md)

## Manual work and readiness

Phase 1.3 still needs owner observations for Continue, Regenerate versus reviewed Alternative, swipes, impersonation, Stop, partial recovery, allowance and expiry, revocation and restart. Phase 2 still has its synthetic owner checklist for libraries, chronicles, card exchange, appearance, localization and optional private-copy migration checks. Phase 3 adds provider verification, model adherence to the OMP contract, settings projection and the full synthetic operational checklist. [Phase 1.3 backlog](PHASE_1_3_FOLLOWUP_BACKLOG.md) · [Phase 2 checklist](PHASE_2_MANUAL_CHECKLIST.md) · [Phase 3 checklist](PHASE_3_MANUAL_CHECKLIST.md)

The Phase 3 application and offline review are ready for the owner’s separate manual validation. Provider-specific observations remain pending before making any live compatibility claim. Phase 4 work requires separate approval.

## Commit history

| Increment | Implementation | Review evidence |
| --- | --- | --- |
| 3.1 Native preset architecture | `fe9e016` | `c6e7e9b` |
| 3.2 Preset & Module Manager | `4cbf601` | `7000a68` |
| 3.3 Prompt Compiler & Activation | `2065c5d` | `bb121a2` |
| 3.4 Generation Protocols & Macros | `06bd334` | `07c6e18` |
| 3.5 OMP Parser & Native Rendering | `f9999b9` | `a72c024` |
| 3.6 Model Profiles & Context Budget | `d0e81ff` | `c874dec` |
| 3.7 Prompt Inspector Pro | `2011368` | `1d0dea0` |
| 3.8 Obsidian Import & Consolidation | `e1b012b` | This report and indexed evidence |

[Consolidation](PHASE_3_8_CONSOLIDATION_REPORT.md) · [Progress](PHASE_3_PROGRESS.md) · [Compatibility matrix](COMPATIBILITY_MATRIX.md) · [Exact automated results](evidence/phase-3/3.8/TEST_RESULTS.md) · [Visual evidence](evidence/phase-3/3.8/INDEX.md)
