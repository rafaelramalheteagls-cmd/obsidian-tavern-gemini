# Phase 3.9 reliability and polish

December 11, 2026. Two of three live Complete Trackers attempts succeeded on `Cgg507/qwen4-35b-a3b`. The application restored a missing Continuity category and, in a separate attempt, a whole missing Nexus. One structurally malformed patch was rejected without changing the original reply. The exact rejected patch passes an offline replay after the formatter correction. The live success count remains two.

## Scope and provider eligibility

The baseline was implementation `247d66a380e6ec1225e2d9e2fb9944956107bec7` and evidence `b00f447d236fa252135fdd34c0c91e3aa252ab47`. All inference used the synthetic Copper Reach fixture and the existing Windows DPAPI-bound connection to `https://net.beaverai.org/v1`. The owner directly approved one discovery request, up to three recovery requests and up to nine parity requests on a recovery-confirmed route. The shared ledger recorded 12 new inference requests and one separately authorized discovery. Reservations 27–38 bring the cumulative inference total to 38 of 60. Tests used independent histories, one request in flight, a minimum ten-second interval after each completion and zero automatic retries. The free community API and existing approved account established the USD 0.00 path. BeaverNet returned no separate billing receipt. The isolated runner ended with Offline demo selected. [Methodology](LIVE_TEST_METHODOLOGY.md) · [Provider quickstart](https://net.beaverai.org/docs/consumers/quickstart)

One authenticated `/models` call returned HTTP 200 in 2,043 ms. The public Cgg507 card listed required bearer access, 200,000 tokens of context, streaming, same-role turns and mid-chat system messages. It listed no route-specific output cap and no support for `stop`; no stop sequences were sent. The route card had no automation prohibition. Orion was listed as ready with a key requirement and 65,536 tokens of context. It remained unused. The iamroot Qwen alias was still listed and the prior rejection was left undisturbed. No GLM or restricted Blue requests were sent. [Model catalog](https://net.beaverai.org/models) · [Cgg507 card](https://net.beaverai.org/models?model=Cgg507%2Fqwen4-35b-a3b) · [Sanitized discovery and card evidence](evidence/phase-3.9/experiments.json)

## Complete Trackers

Trial 26 on iamroot previously returned HTTP 403 on a bound, single dispatch. The exact model and projected body matched the approved request. The task was authorized under Continue and requested a footer-only patch, whereas ordinary RP requests asked for a full response. This run confirmed that the protected connection and the same application workflow can succeed on a separately authorized Cgg507 route. The 403 cause remains unresolved. Account entitlement, alias routing, route policy and treatment of that payload remain possible explanations. The status supplied no evidence to choose one. [Prior HTTP 403 evidence](PHASE_3_FINAL_RECOVERY_VALIDATION.md)

| Trial | Missing content | HTTP / finish | Time | Estimated input / reported input + output | Publication |
| --- | --- | --- | ---: | --- | --- |
| 27 | Whole Nexus | 200 / `stop` | 11,021 ms | 14,406 / 8,584 + 705 | Rejected. Four Continuity groups shared one wrapper. Original intact and selected. |
| 28 | `obs-T13` Continuity | 200 / `stop` | 7,251 ms | 14,729 / 8,825 + 358 | Accepted with the source and surrounding tracker bytes preserved. |
| 29 | Whole Nexus | 200 / `stop` | 15,604 ms | 14,406 / 8,584 + 887 | Accepted with the source narrative, original revision and world unchanged. |

All three bodies matched the fingerprint shown during the application workflow. The Inspector retained the exact visible patch digest, effective settings, terminal metadata, reasoning presence and token counts. Every patch matched the Gateway's visible extraction. Reasoning counts were unavailable. The report records reasoning presence only.

Previously, an otherwise valid Nexus with one required category missing did not qualify for completion. Tavern now requests only that category, inserts it in canonical tracker order and validates the full result. The request and publication retain the original reply and its provenance. The workflow rejects unexpected narrative, extra categories and ambiguous source structures. A failed or cancelled completion leaves the accepted reply in place, and a complete repaired reply offers no further completion. The previous ordinary Continue semantics remain in use for the other supported cutoffs.

The completion workflow now applies the existing wrapper-only Continuity repair to an unambiguous patch before final validation. It retains the original provider patch in the attempt and records whether the wrapper was reworked. Offline replay of trial 27 validated four records, retained both original text slices byte-for-byte and preserved every field value. The live trial remains a rejection. A second correction declines publication when a wrapper-only repair would leave two records with the same trimmed `Fact`; paraphrase-level duplicates still require review. [Exact responses, proof and replay hashes](evidence/phase-3.9/experiments.json)

## Prompt and response parity

Sampling was `temperature=0.8`, `top_p=0.95`, streamed Chat Completion, 4,096 requested output tokens and a 180-second deadline. Tavern's local context budget was 32,000. The fixture kept the same character, persona, greeting, user message, preset revision and active modules for every trial. Native and Compatibility both dispatched 55 system messages, one assistant message and one user message. Each had the same projected body SHA-256 `835cfbf12c822199ddba727231d9c1f134ae474e1a7114579dafdd3522dde648`. Their 1/3 results are samples from the same request and establish no strategy advantage.

| Trial | Client | HTTP / finish | Time | Reported input + output | Original OMP result |
| --- | --- | --- | ---: | --- | --- |
| 30 | Tavern Native | 200 / `stop` | 40,210 ms | 8,007 + 3,666 | Invalid nested Continuity wrappers |
| 31 | Tavern Native | 200 / `stop` | 29,737 ms | 8,007 + 2,771 | Valid |
| 32 | Tavern Native | 200 / `stop` | 35,098 ms | 8,007 + 3,870 | Invalid Continuity records wrapped as Internal States |
| 33 | Tavern Compatibility | 200 / `stop` | 25,460 ms | 8,007 + 2,744 | Valid |
| 34 | Tavern Compatibility | 200 / `length` | 57,233 ms | 8,007 + 4,096 | Incomplete open Nexus after provider token limit |
| 35 | Tavern Compatibility | 200 / `stop` | 166,459 ms | 8,007 + 2,552 | Invalid unsupported Continuity record wrapper |
| 36 | Pinned SillyTavern | 200 / `stop` | 21,179 ms | 8,011 + 4,020 | Valid |
| 37 | Pinned SillyTavern | 200 / `length` | 21,287 ms | 8,011 + 4,096 | Incomplete open Nexus after provider token limit |
| 38 | Pinned SillyTavern | 200 / `length` observed | 21,753 ms | Unavailable | Reasoning only, no visible reply |

The six Tavern streams all reached the expected transport terminal. All six extracted replies matched the provider-visible digest. Thus trials 30, 32 and 35 show malformed model output, and 34 shows provider termination at the requested output cap. An accepted narrative status and structurally valid trackers are separate results. [Per-attempt dispatch and response evidence](evidence/phase-3.9/experiments.json)

The upstream reference is SillyTavern 1.19.1 at `82b64a45c34facbc98ff4b9f33c067d3ccab6a17`. Its isolated preflight initially showed unresolved variables and a racing character selection. Waiting for upstream startup and using its local import endpoint with a single awaited selection yielded the exact 58 message hashes from the pinned fixture. Upstream compilation and display ran against loopback. The host validated every role and message, projected the exact effective request through Tavern's Gateway, and relayed the normalized result back to upstream. It kept the key outside the borrowed application. This comparison measures upstream's actual prompt and display via that relay; an upstream provider adapter making its own direct request is outside the test.

The pinned upstream prompt produced one valid Nexus in three live trials. Both visible replies, including the `length`-terminated partial, matched the Gateway's visible bytes when stored in the SillyTavern chat. The third request yielded a reasoning signal and a `length` choice finish without visible content. The Gateway classified it `reasoning-only` and ended before it could record the SSE terminal or provider usage. The relay sent a local failure to SillyTavern. Across all nine parity attempts, eight recorded a complete SSE transport and three were first-pass structurally valid. Across all 12 Phase 3.9 inference attempts, 11 recorded a complete SSE transport. The three-per-client sample gives no basis for causal claims about prompt differences or expected rates. [Sanitized attempt rows and display hashes](evidence/phase-3.9/experiments.json)

The extra upstream system message is `[Start a new Chat]` at zero-based position 53. The greeting and user text that follow matched byte-for-byte. R02 immediately precedes O01 in both clients, at positions 55/56 in Tavern and 56/57 upstream. There is no observed reversal. O02, O04 and R02 expansions match the earlier pinned capture, and the O01 Nexus declaration matches byte-for-byte. The five ASCII spaces outside that declaration remain a known whitespace difference with unresolved origin. The marker is a known client difference. No global projection change was warranted. [Pinned comparison and positions](SILLYTAVERN_PROMPT_PARITY_REPORT.md) · [Ordering evidence](evidence/live-validation-final/ORDER_RECHECK.json)

## Local limits and partial responses

The two historical Sheer Qwen `limit` outcomes recorded no specific subtype, so the exact historical cap is unknown. A loopback test independently reproduced a plausible failure mode with 4,000 small frames, repeated envelope metadata and under 32,000 visible characters. Legal token framing exceeded the former 1 MiB stream envelope. Only the streamed transport ceiling increased, to 4 MiB. Nonstream JSON remains capped at 1 MiB. SSE still has a 65,536-character frame ceiling and an 8,192-event ceiling. The 32,000-character choice/output limits, 4,096-character opt-in reasoning preview ceiling, timeout and Inspector retention protections remain in force. The Inspector distinguishes the exact transport subtype from a provider `length` terminal. A safe visible partial is retained for explicit review and the failed-attempt panel shows the exact limit. The preexisting accepted response remains available. [Regression commands and output](evidence/phase-3.9/offline-checks.txt)

## Semantic integrity and repair

The synthetic rubric keeps exact positive and negative controls for player agency, knowledge boundaries, directed relationships, continuity and tracker integrity. All labeled pairs can pass structural validation. Human assessment checks the source, uncertainty and whether the player actually chose an action. Trial 31 kept Mira's affinity and trust separately unchanged and left Rowan's answer open, but introduced a prior flood event and timing for the west steps absent from the fixture. Trial 33 left the offered action to Rowan and kept affinity/trust unchanged. It added white and red signals and a week-long chapel-clock fault. Trial 36 named the chapel as the bell source. Trial 33 named the mill and called the chapel unreliable. The role and history evidence locates these details in the model's visible replies. The shared prompt only established the third bell. The test supplies no basis for attributing the additions to prompt projection or for endorsing their persistent use as facts. No result establishes semantic correctness across the five dimensions.

Coverage verifies unchanged valid replies, byte-preserving repair, exact duplicate fact rejection, idempotence, immutable original attempts, deferred handling of alternatives until acceptance, rejection of ambiguous shapes and no automatic repair for Impersonate or cancelled/dropped results. Recovery does not publish durable world changes. The five-category assessment uses exact synthetic text and human labels. It adds no inference judge or automatic narrative edits. [Rubric and controls](evidence/phase-3.9/semantic-rubric.json) · [Live examples](evidence/phase-3.9/experiments.json)

## Bundle, estimator and verification

The initial Vite JavaScript bundle fell from 508.18 to 481.38 kB and from 151.30 to 144.22 kB gzip. API Connections now loads when opened in Settings as a 27.33 kB chunk, 8.82 kB gzip. The production build emitted no bundle-size warning. Startup, Settings, mobile and offline workflows passed existing browser checks. No client latency benchmark was taken. The UTF-8 estimate reported 13,578 input against the provider's 8,007 for the parity fixture, 69.6% higher. The earlier grouped fixture estimated 13,384 against 7,795, 71.7% higher. The estimator remains unchanged because these are a few fixtures on particular provider routes.

| Verification | Result |
| --- | --- |
| Application TypeScript, four runner typechecks, dependency boundaries | Passed |
| Production build | Passed |
| Vitest | 259 passed in 35 files, including the original 246, in 16.95 s. Zero failures or skips. |
| Playwright | 22 passed in one worker, including all 22 original cases, in 2.1 minutes. Zero failures or skips. |
| Actual visual evidence | Desktop and mobile recovery, response-limit diagnostics and historical attempts. |

Vitest completed before Playwright. Tests used the pinned local preset, loopback-only Chromium, Windows Node 24.24.0 and no provider calls. [Exact commands and output](evidence/phase-3.9/offline-checks.txt) · [Screenshot index and reproduction](evidence/phase-3.9/INDEX.md)

## Remaining limits and commits

The sample is too small to establish a route reliability rate. Continue to separate transport, first-pass OMP, formatting correction, explicit recovery and semantic quality. The old 95% first-pass target remains unsubstantiated. Two open items are the exact iamroot 403 cause and historical Sheer limit subtype. The original Obsidian Preset, the Laboratory workspaces and the personal SillyTavern installation were unchanged. Phase 4 remains deferred.

- Baseline implementation `247d66a380e6ec1225e2d9e2fb9944956107bec7` and evidence `b00f447d236fa252135fdd34c0c91e3aa252ab47`.
- Phase 3.9 implementation `54eb8ab76f6dea7fe3fa02d9828bb7411c0c4a63`.
- The review archive's `LOCAL_COMMIT.txt` identifies the final evidence commit.
