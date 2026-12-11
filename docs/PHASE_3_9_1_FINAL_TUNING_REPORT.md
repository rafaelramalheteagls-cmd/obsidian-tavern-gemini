# Phase 3.9.1 final tuning and FreeInference validation

December 11, 2026. FreeInference served all 12 authorized synthetic requests through Tavern's existing Gateway. On the original preset, GLM 5.3 Flash delivered a first-pass World opening and valid Nexus in 3/3 trials. DeepSeek V4 Flash delivered visible narrative in 3/3 and omitted the Nexus in every trial. GLM completed all three explicit tracker recovery cases and preserved the original narrative. The experimental T13 clarification remains available for review as a separate preset copy.

## Scope and provider eligibility

The investigation started from implementation `54eb8ab76f6dea7fe3fa02d9828bb7411c0c4a63` and evidence `d425a172fbb3e3f7c10a88574a3070dd75c7b75e`. The selected FreeInference connection in the owner practice root had an enrolled Windows DPAPI credential, the approved `https://freeinference.org/v1` endpoint and discovery enabled. The original saved profile used optional bearer with the key present. The isolated inference copy required the same bound bearer. Its 8,192-token output setting followed the brief. The owner's 8,196-token profile and BeaverNet connection stayed unchanged. [Operations](OPERATIONS.md) · [Phase 3.9 baseline](PHASE_3_9_RELIABILITY_POLISH_REPORT.md)

FreeInference describes an experimental research service, advertises an OpenAI-compatible API, and may retain prompts and responses or route them to another provider. Its terms allow the service to limit automated traffic and prohibit bypassing controls. This controlled validation used only the approved fictional Copper Reach fixture and source prompt. FreeInference states that it does not charge users. Dollar-denominated model rates debit the account quota, which resets at 00:00 UTC. No charge, quota exhaustion, `Retry-After` or permission failure was observed. The account's daily allocation and numeric request-rate limits were unavailable in the retained inventory. Use one in-flight request and allow at least ten seconds after completion for this validation scope. [Terms, updated December 7, 2026](https://freeinference.org/terms) · [Official quota and model documentation](https://doc.freeinference.org/models) · [API quickstart](https://doc.freeinference.org/quickstart)

One authenticated `GET /v1/models` returned HTTP 200 in 1,498 ms and yielded all five rows below. The public service monitor fetched during preflight displayed December 6 probe results. Those historical availability indicators establish neither an outage nor account access on December 11. The live GLM and DeepSeek results confirm service on the configured account for the observed requests. [Authenticated inventory](evidence/phase-3.9.1/discovery.json) · [Public monitor](https://status.freeinference.org/)

| Authenticated identifier | Context in discovery | Official output / capability | Observed use |
| --- | ---: | --- | --- |
| `glm-5.3-flash` | 1,000,000 | Approximately 131K maximum output. Always-on reasoning per official docs. Inventory lists `none`, `low`, `medium`, `high`, `max` as effort values. | Nine live requests, including recovery. Default effort. |
| `deepseek-v4-flash` | 1,000,000 | Approximately 393K maximum output. Public docs mention reasoning controls; the retained account row supplied no accepted effort values. | Three live requests. Default effort. |
| `qwen3.6-35b` | 262,144 | 8K maximum output. Public docs identify this route as non-thinking. | Discovered. No inference. |
| `qwen4-35b-a3b` | 1,048,576 | Account row lists `none`, `low`, `medium`, `high`, `xhigh` efforts. Output limit unavailable. | Discovered. No inference. |
| `bge-m3` | 8,192 | Embedding endpoint. | Discovered. Outside RP. |

The advertised output sizes above come from the public model guide. Only the configured 8,192-token request was exercised, and accepted effective sampling was verified by actual HTTP responses. The documentation advises that routing can apply smaller caps. The GLM inventory's literal `none` effort value does not establish a way to disable reasoning. The official guide says `thinking: {"type":"disabled"}` leaves this model's reasoning on. The public `X-Reasoning-Passthrough` setting controls response exposure, independently of whether a model reasons. It was left at the default. [Model capabilities](https://doc.freeinference.org/models) · [API headers](https://doc.freeinference.org/api_headers)

## Effective experiment settings

All requests used streaming, `max_tokens=8192`, `temperature=0.8`, `top_p=0.95`, a 32,000 local context budget and a 180-second deadline. They omitted stop sequences, custom sampling extensions and provider reasoning overrides. The Native compiler retained separate messages, order `100000`, R02 Lean Reasoning and the T01, T02, T03 and T13 contracts. Every initial trial began with the same accepted greeting and exact synthetic user turn. The original baseline compiled 55 system messages, one assistant message and one user message. Both models had the same messages SHA-256 `5a4908903c89313d5bdf285d59edbbe12279e2fd1b969f106fc3f97e2fffaf2e`. Both model IDs were echoed as requested. OMP narrative acceptance and tracker compliance were evaluated separately. [Fixture and method](LIVE_TEST_METHODOLOGY.md) · [Settings, hashes and per-field results](evidence/phase-3.9.1/experiments.json)

| Trial | Configuration | Duration | Reported input / completion | Visible RP or patch result |
| --- | --- | ---: | ---: | --- |
| 39 | GLM original | 12,941 ms | 7,576 / 741 | Valid opening and Nexus |
| 40 | GLM original | 12,884 ms | 7,576 / 658 | Valid opening, Nexus and closing |
| 41 | GLM original | 10,716 ms | 7,576 / 695 | Valid opening and Nexus |
| 42 | DeepSeek original | 4,295 ms | 7,726 / 305 | Valid opening, missing entire Nexus |
| 43 | DeepSeek original | 4,840 ms | 7,726 / 371 | Valid opening, missing entire Nexus |
| 44 | DeepSeek original | 3,319 ms | 7,726 / 192 | Plain narrative, missing opening and Nexus |
| 45 | GLM experimental T13 | 9,418 ms | 7,715 / 683 | Valid opening, Nexus and closing |
| 46 | GLM experimental T13 | 9,759 ms | 7,715 / 697 | Valid opening and Nexus |
| 47 | GLM experimental T13 | 5,379 ms | 7,715 / 321 | Valid opening, missing entire Nexus |
| 48 | GLM repair A | 5,785 ms | 8,149 / 356 | Whole Nexus recovered, first-pass patch |
| 49 | GLM repair B | 4,579 ms | 8,375 / 310 | Continuity recovered, first-pass patch |
| 50 | GLM repair C | 4,684 ms | 8,155 / 310 | Four Continuity records recovered, first-pass patch |

All 12 rows returned HTTP 200, finish `stop` and the required `[DONE]` terminal. Each exact provider-visible hash matched Tavern's extracted output, including the four missing-Nexus replies. No truncated, empty, interrupted, rate-limited or malformed SSE was observed. Existing offline stream, timeout, partial, cancellation and error tests were retained. Those tests cover null or empty terminal delta and numeric reasoning usage; the live summary does not count individual delta shapes. No dedicated FreeInference adapter was needed. [Synthetic visible outputs, checks and provenance](evidence/phase-3.9.1/experiments.json)

## Reasoning, budgets and interpretation

GLM exposed a reasoning signal in all nine attempts. DeepSeek exposed none in its three default requests. A missing signal does not establish that a provider performed no internal reasoning. Numeric reasoning counts were unavailable in all 12 attempts. Reported completion counts cannot establish how much hidden reasoning the provider counted in this run. Reasoning was never displayed or retained as model-private text. Visible fictional NPC `Thought:` tracker fields are part of the RP output. The R02 prompt instruction, provider effort, output cap and local display preference remained separate.

The original-preset GLM median was 12,884 ms and DeepSeek's median was 4,295 ms. DeepSeek's shorter replies contained 192–371 reported completion tokens and still stopped normally without the requested Nexus. They show a model-level omission in the visible payload, with no evidence of cap exhaustion, extraction loss or a rendering issue. The earlier 4,096-cap BeaverNet evidence included two `length` results at 4,096 and a reasoning-only response. That cross-model, cross-provider comparison is observational. The largest FreeInference completion count was 741. These samples provide little reason to spend the remaining three requests on a cap or effort experiment. The run ended after recovery, with no Qwen or BeaverNet fallback.

Tavern's original-preset input estimate was 13,578, 79.2% above GLM's 7,576 and 75.7% above DeepSeek's 7,726. The experimental GLM prompt increased the estimate to 13,804 and reported input to 7,715. Keep the conservative estimator. No client-wide output or reasoning default changed. [Previous 4,096-token runs](PHASE_3_9_RELIABILITY_POLISH_REPORT.md) · [Current token evidence](evidence/phase-3.9.1/experiments.json)

## Experimental T13 and tracker recovery

The T13 draft adds a two-record illustration with generic placeholders within `obs_t_continuity` and explicitly marks the example as formatting only. No other module, tracker field, activation, ordering, or model setting changed. The resulting preset was separately pinned for trials 45–47. Its estimated input rose by 226 tokens. All six GLM normal outputs had zero repeated-wrapper errors in the original three and experimental three. The experiment therefore shows no measured improvement. The variant produced 2/3 first-pass valid responses versus 3/3 for the original, with one whole-Nexus omission. The valid experimental replies used one Continuity record each and copied no example placeholders. The result cannot establish whether the clarification helps when the model emits several records. The draft was not promoted. [Exact proposed diff](evidence/phase-3.9.1/T13_EXPERIMENT_DIFF.md)

Trials 48–50 clicked the actual **Complete Trackers** control in the isolated browser. Case A used retained synthetic trial 22 with its entire Nexus absent. Case B removed only Continuity from valid trial 1. Case C removed only Continuity from trial 31, whose retained prose supported multiple facts. Case C returned four complete wrappers. All three first-pass patches validated before publication, consumed one request each and preserved the surrounding bytes, original swipe, provenance, and world state. No additional narrative, regenerated existing tracker category, or duplicate exact fact was accepted. The existing wrapper-only repair pass was available but none of the three live patches needed it. Offline replay of the exact older grouped patch again produced four individually wrapped records and a valid assembled result while preserving source bytes. This offline replay remains separate from the three live passes. [Recovery proof and replay](evidence/phase-3.9.1/experiments.json)

## Semantic assessment

| Area | Representative observations |
| --- | --- |
| Player agency | Trials 39 and 44 left the choice to board or wait open. Trial 46 advanced Rowan onto the landing boards and supplied a soaked courier coat and satchel beyond the exact declared action and established character facts. The roleplay still left his next decision open. |
| Character knowledge and authenticity | Mira takes practical initiative with rope, lantern and shelter in both models. Trial 45 framed the purpose of Rowan's cargo as her own speculation. Trial 41 introduced Odo already bailing at the boat and supplies no independent access path beyond Mira's assertion. The controlled scene did not exercise an explicitly hidden player thought. |
| Relationships | Trial 39 gave Mira-to-Rowan affinity `+2` after a routine question, with no supporting interaction. Trust remained unchanged. Other completed GLM relationship trackers showed zero changes and retained the directed pair. The scenario had no established offscreen relationship to test. |
| Continuity | DeepSeek trial 42 changed the established blue signal to a warning to turn back. Trial 44 supplied the correct east landing and third bell. GLM trials 39, 40 and 41 preserved those two anchors while adding differing bell sources, far-bank rules and fare details. Trial 40's tracker described the third bell as arrival even though the established line was departure. Those variants and attributions need review before treating them as enduring facts. |
| Tracker evidence | Recovery trial 50 retained the unanswered cargo question as an unresolved obligation. Its lantern record overlaps the landing fact, though their exact text differs. Exact duplicate detection and wrapper validity cannot settle that semantic overlap. No trial published a persistent world mutation. |

The observations locate the deviations in visible model output. The capture confirms the same source instructions for the original trial pair, with exact bytes preserved after extraction. It establishes no general semantic score or causal explanation for divergent model behavior. [Rubric](evidence/phase-3.9/semantic-rubric.json) · [Exact synthetic replies](evidence/phase-3.9.1/experiments.json)

## Focused correction and Inspector verification

Trial 44 exposed a misleading Inspector label. For plain text under a contract that also permits pure OOC, the parser intentionally returns `roleplay-or-ooc` uncertainty without inventing an RP classification. The Inspector previously led with “Structurally valid” for that result. It now says “No OMP blocks found. Roleplay compliance is unverified.” The localized UI preserves the OOC path, and the redacted export includes the parser assessment and uncertainty alongside its diagnostics. Trial 44 counts as an RP failure because the controlled prompt and actual text are narrative. Its captured output stays byte-identical.

The live Inspector captured attempt identifiers, route, requested and returned model, effective settings and preset, body fingerprint, HTTP status, finish, terminal, elapsed duration, paired token counts, visible response and structural evidence. The explicit visible exports for the nine normal attempts matched the retained visible text and request fingerprints. The recovery trace recorded source/result revisions and whether a formatting correction was applied. Transport and exact request artifacts in the Inspector use local bounded retention. Re-opening trial 44 after restart reproduced the structural assessment from the saved revision; the during-run Inspector and sanitized report retain its actual transport details. [Evidence locations and screenshot provenance](evidence/phase-3.9.1/INDEX.md)

## Model profile recommendations

| Route | Recommendation and evidence strength |
| --- | --- |
| FreeInference `glm-5.3-flash` | Supported by this small controlled sample. Start from the original preset, 32,000 context, 8,192 requested output, 0.8 temperature, 0.95 top P and default provider effort. Keep streaming with strict `[DONE]`, separate messages and a 180 s deadline. Use one in-flight request and pace at least 10 s after each completion, or longer if required. Continue to inspect trackers before relying on them. |
| FreeInference `deepseek-v4-flash` | Transport-only positive evidence for the same settings. The three normal results omitted the Nexus. Use the tested settings only as a reproduction profile for RP with required trackers; the study does not support this model as its default. |
| FreeInference `qwen3.6-35b` | Inventory and documentation evidence only. Catalog confirms 262,144 context and a documented 8K output maximum. No RP, sampler, or completion behavior was verified in the application. |

## Verification, limitations and commits

- The ledger reconciled at 38 before dispatch and at 50 of 60 after 12 new inference requests, one separate authenticated discovery, no retries and no optional calls. The shortest observed gap was 10,078 ms. The isolated profile ended at Offline demo.
- The original preset digest remained `4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3`. Both Laboratory projects, the pinned upstream reference and the personal SillyTavern installation were outside the write scope. No remote account key, private conversation, reasoning content, database or pairing link is included in the review package.
- The 95% first-pass OMP target remains unestablished. Historical iamroot HTTP 403 and Sheer size-limit subtypes remain unresolved. Account-specific numeric quotas, provider reasoning accounting and the impact of alternate caps or effort levels are still unavailable. No Phase 4 work was started.
- Application TypeScript, five runner typechecks, architecture boundaries and the production build passed. Vitest passed 261 in 35 files in 14.78 s, including the original 259. Playwright passed all 22 cases in one worker in 2.0 minutes. Both suites ran offline, Vitest before Playwright, with zero failures or skips. [Exact commands and output](evidence/phase-3.9.1/offline-checks.txt)
- Local implementation `f2327cbe22610e041e3a1febfbd0b7b560d1136b`. The final review archive includes the exact evidence commit in `LOCAL_COMMIT.txt`.
