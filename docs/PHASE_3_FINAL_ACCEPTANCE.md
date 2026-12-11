# Phase 3 final acceptance assessment

Updated December 11, 2026, through Phase 3.9.1. The Phase 3 application is verified offline and explicit tracker recovery succeeded on two independently tested routes. Reliable first-pass Nexus generation is still model- and scenario-dependent. The earlier 95% first-pass OMP target remains unestablished. [Phase 3.9.1 report](PHASE_3_9_1_FINAL_TUNING_REPORT.md) · [Phase 3.9 report](PHASE_3_9_RELIABILITY_POLISH_REPORT.md)

| Dimension | Current assessment |
| --- | --- |
| First-pass model compliance | FreeInference on the original Copper Reach preset gave GLM 3/3 and DeepSeek 0/3. GLM with the experimental T13 revision gave 2/3 and showed no improvement. Phase 3.9 gave 1/3 each for Tavern Native, Tavern Compatibility and pinned SillyTavern on Cgg507. The earlier multi-model group had 7/19 independent first-pass valid outputs. These small groups have different model and experiment settings. |
| Explicit tracker recovery | FreeInference GLM completed 3/3 actual UI recovery attempts on both whole and single-category omissions, including a four-record Continuity patch. Cgg507 completed 2/3. The historical iamroot request returned 403 with zero publication and the exact refusal cause remains open. These recovery attempts are excluded from first-pass totals. |
| Deterministic local repair | The earlier applied fixes passed 10/10 offline replays. The exact Cgg507 rejected patch also replayed successfully within the Phase 3.9 recovery framing rules. The resulting derived revision preserves existing fields and narrative bytes. The original response remains available. |
| Transport and response extraction | FreeInference produced 12/12 complete HTTP 200 streams with `stop`, `[DONE]` and matching visible hashes. Phase 3.9 recorded 11/12 complete SSE terminals. Current stream safeguards distinguish envelope, frame, event and visible-content limits. The historical Sheer failures lack specific limit subtype evidence. |
| Semantic integrity | Human review found inconsistent lantern meanings, unsupported past events and an unearned affinity increase even across structurally valid results. Exact duplicates and format are bounded mechanically. Attribution, agency and semantic duplication still require review. |
| Inspector and local safeguards | Actual during-run evidence includes dispatch, HTTP, finish, settings, usage and visible reply. Plain text without OMP now shows unverified RP compliance. The free-route experiments did not expose numeric reasoning counts. Local caches bound historical wire diagnostics. |

## Current application behavior

The application preserves the source reply, parsed tracker evidence and any derived revision separately. A local correction changes supported tracker framing only. Complete Trackers requires an explicit action and a matching live grant. It can fill a whole Nexus or a deterministically bounded missing category, validates the complete result and preserves the previous reply on failure. Unvalidated tracker text stays outside persistent world state. An accepted narrative can still have missing trackers. [Recovery history](PHASE_3_FINAL_RECOVERY_VALIDATION.md) · [Current recovery evidence](evidence/phase-3.9.1/experiments.json)

The strongest current profile for this fixture is FreeInference GLM with the original preset and documented default reasoning behavior. Keep the provider eligibility check and use the transparent output, streaming, deadline and pacing settings in the final tuning report. DeepSeek's streaming passed but its original-preset output omitted the Nexus in all three samples. The independent T13 draft is experimental and was not promoted. The conservative token estimator and global projection defaults remain in use. [Profile recommendations](PHASE_3_9_1_FINAL_TUNING_REPORT.md#model-profile-recommendations)

## Remaining gaps

- **Provider and model variability.** The earlier 403 cause, historical Sheer limit subtypes, account-specific FreeInference numeric quotas and reasoning accounting still lack direct evidence. The current samples cannot establish reliability across accounts and scenarios. [Prior multi-model evidence](PHASE_3_MULTI_MODEL_LIVE_VALIDATION_REPORT.md)
- **Phase 4 compatibility.** The pinned SillyTavern prompt and display comparison ran successfully through the credential-safe host relay. Broader format and projection coverage and upstream direct-provider behavior remain outside that sample. Phase 4 awaits owner approval. [Pinned prompt comparison](SILLYTAVERN_PROMPT_PARITY_REPORT.md) · [Compatibility matrix](COMPATIBILITY_MATRIX.md)
- **Phase 5 persistent World Engine.** Typed state changes still require semantic validation, actor knowledge, provenance, branch isolation and rollback. [Roadmap](ROADMAP.md) · [Architecture](ARCHITECTURE.md)

The application and runner checks, test counts and actual screenshots are linked from the final tuning report. The cumulative investigation ledger closed this phase at 50 of 60 with no retries in Phase 3.9.1. [Exact verification log](evidence/phase-3.9.1/offline-checks.txt)
