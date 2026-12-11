# Phase 3 autonomous reliability investigation

Three application defects were confirmed and corrected. Tavern now associates a completed response with the corresponding Inspector export, can pin a default RP configuration on new sessions, and can explicitly retry a response against the already committed user turn. The cause of intermittent BeaverNet Nexus omissions remains undetermined. Automation permission for the exact route could not be established, so the investigation used 30 controlled offline requests and zero live requests.

## Investigation timeline

1. Reviewed the Phase 3 reports, compiler, Gateway, authorization flow and pinned reference. Checked BeaverNet's public documentation and recorded the permission gap before any dispatch. The isolated existing owner profile had an encrypted Windows credential record. Its saved context was 32,000 and its saved maximum was 8,196 with streaming off. No credential was decrypted. This profile snapshot does not establish the settings of any prior dispatched request. [BeaverNet catalog](https://net.beaverai.org/models) · [Client quickstart](https://net.beaverai.org/docs/consumers/quickstart)
2. Traced the retained Inspector artifact separately from attempt history. Confirmed that the ordinary accepted-reply Inspector path omitted the attempt association. Checked the isolated narrative store read-only. It contained three configuration records without a preset and one consecutive identical user-revision pair whose first Normal attempt was recorded as failed. Those counts disclose no narrative, IDs or credentials.
3. Reproduced the compiler and projection shape with the original preset and clean Copper Reach fixture. Ran the five Tavern configurations through simulated HTTPS and captured five exact upstream backend POST bodies at a local mock. Implemented the application fixes and reran both the focused and complete offline suites.
4. Captured the completed and failed attempt, extracted response export, default configuration, valid and absent Nexus and mobile chat from the compiled application. Prepared a separately scoped owner-operated command that permits one explicitly reviewed synthetic request per disposable profile.

## Confirmed application causes

| Area | Before | After and evidence |
| --- | --- | --- |
| Inspector export | The recent accepted plan had canonical and projected compilation data but no selected attempt. The export looked retained while its response and transport came from an empty History selection. A user could also change the history selector without changing the export target until pressing Inspect. | The recent plan carries its actual attempt ID. The ordinary prompt action loads that record after a completed turn with an empty composer. Chat also offers direct completed and failed attempt inspection. Changing the History selection loads the new target and ignores older in-flight selections. The browser exported the exact synthetic response with HTTP 200, `stop`, query fingerprints, reported usage and dispatched settings, then independently verified the HTTP 422 export. Preview, no visible response and expired or unavailable evidence have explicit labels. |
| Bounded evidence | Content retention prioritized the larger compiled request. A combined record could drop a small available response before dropping the prompt. | The existing 12-entry memory cache now prioritizes extracted visible response and safe metadata. The 512 KiB cap still applies to the combined artifact. The export distinguishes request and canonical hashes, provider-returned model, actual sampler and `max_tokens` values, transport completeness, structural result and provider numeric usage. Hidden reasoning, raw headers, provider error bodies and internal permits are excluded. |
| Session inheritance | Quick chat and character play created an unbound configuration. Chronicles used a campaign preset only when already configured. Editing or importing a preset did not set a default. | **Use for new chats** pins the selected session’s revision, order, strategy and model preferences for future sessions. A campaign preset takes precedence. Explicit preset-free creation remains available. Existing sessions keep their stored revisions. An unavailable default blocks creation until corrected or bypassed by the deliberate preset-free choice. The SQLite regression covers Normal, Continue, Regenerate, Alternative and Impersonate. |
| Repeating a failed send | The engine committed the user turn before transport. A new ordinary Send created a second user revision. The old UI could also restore the text after a connection failure without checking whether that user revision was already committed. | The retry action references the exact failed or cancelled user head. Its generation starts without writing another user revision. A post-error refresh restores draft text only when the attempted user revision is absent. Duplicate in-flight submission and stale retry are rejected. Two intentional identical sends still create distinct turns. Tests cover rejection before commit, reasoning-only failure, cancellation during retry, successful retry and intentional repetition. Existing tests cover Regenerate, partial recovery, session isolation and alternatives. |

## Captured request comparison

All samples used the original v0.9.9.7 preset, both actor definitions, one greeting, the same user question, scope `100000`, and R02 with T01, T02, T03 and T13. All 30 outgoing mock bodies used the requested `max_tokens=4096`, `temperature=0.8` and `top_p=0.95`. The only dispatch parameter change among Tavern cases was `stream=false` in F. No outgoing request contained a stop sequence or a reasoning parameter. The offline model route ID was `synthetic-copper` and the mock's returned ID was `synthetic-backend` when a response supplied it. Neither identifies a BeaverNet backend.

| Scenario | Compiler and transport | Canonical / projected | Estimated input | Mock requests |
| --- | --- | ---: | ---: | ---: |
| A | Native, separate, SSE | 57 / 57 | 13,578 | 5 |
| B | Native, grouped, SSE | 57 / 4 | 13,384 | 5 |
| C | Compatibility, separate, SSE | 57 / 57 | 13,578 | 5 |
| D | Compatibility, grouped, SSE | 57 / 4 | 13,384 | 5 |
| E | Pinned SillyTavern, SSE | unavailable / 58 | unavailable | 5 |
| F | Native, separate, JSON | 57 / 57 | 13,578 | 5 |

A and C emitted identical bodies. B and D emitted identical bodies with two system messages, one assistant and one user message. The longest grouped message was 31,388 UTF-8 bytes. Each ungrouped Tavern request had 55 system messages, one assistant message and one user message. Upstream added a system message before the history. The A and E comparison matched 51 of 57 Tavern messages at the same position and 54 of 57 anywhere by exact role and text digest. O04 matched exactly at position 31. R02 matched exactly at positions 55 and 56, and O01 followed it at positions 56 and 57. O01 differed as a whole, while its enclosed Nexus declaration block matched exactly. The projected grouped messages retained O01, O04 and R02. All five retained E bodies had one exact fingerprint. [Focused source and capture reconciliation](SILLYTAVERN_PROMPT_PARITY_REPORT.md#live-resume-order-recheck)

## Response results

The same deterministic outcomes repeated once per Tavern scenario. E records the exact upstream request and the mock response presented to SillyTavern. Tavern parser and UI assertions apply to A, B, C, D and F.

| Fixture | Transport evidence | Tavern classification |
| --- | --- | --- |
| Complete | HTTP 200, `stop`, SSE `[DONE]` or complete JSON | Full visible response preserved. Opening World State, narrative, complete Nexus, Internal States, Relationships, Continuity and closing World State were structurally valid. |
| Absent | HTTP 200, `stop`, complete transport | Visible narrative accepted. Parser identified the required Nexus as missing. |
| Length | HTTP 200, `length`, complete transport framing | Visible output retained as a partial. Nexus opening present, unclosed structure and provider output limit. |
| Malformed | HTTP 200, `stop`, complete transport | Visible reply retained and wrong close classified as invalid markup. No automatic repair or state publication. |
| HTTP error | HTTP 422, no completion or usage evidence | `unprocessable`. No visible response. Failed Regenerate preserved the accepted head in the browser. |

The synthetic fixture gave Tavern 20/25 transport-complete samples and 5/20 structurally valid responses among them, by design. These are fixture frequencies. Agency and continuity were checked against the synthetic prose in the browser and remain separate from parser success. Exact visible extraction was verified for the streamed and nonstreamed fixtures. No reproduced application transport defect remained in the exercised matrix. The exhaustive regressions also cover incomplete streams, timeout, cancellation, local swipe selection without dispatch, and candidate isolation.

**Live accounting.** Zero inference requests, zero failed live attempts, zero discoveries and zero connection probes. No live provider usage or charges were incurred. First-pass success, transport success, structural validity, repair success and the 95% target remain unverified. The owner’s earlier report of two absent and one complete Nexus with clean history excludes incomplete prior responses as a necessary condition. It cannot distinguish provider rejection, provider-side truncation, visible extraction or genuine instruction noncompliance for a specific historical attempt. Prompt grouping, different upstream ordering and provider implementation variation remain hypotheses for model-level effects. No automatic recovery or new repair request was added. The existing Native Continue path remains available for an eligible incomplete footer with explicit user initiation and original revision preservation.

## Verification and handoff

Validated implementation commit `8834180d525b56acbeec8f2491de6725c91f6d9a`. The preceding hotfix was `88687a527f066322f01158776737e6cf55fae789`.

All previous 231 Vitest and 22 Playwright cases were retained. Three Vitest cases were added and the browser regression was extended. TypeScript, package boundaries and production build passed. Vite reported one main-bundle size warning. The exact output, actual screenshots, sanitized per-attempt JSON and checksums are in the review evidence. [Evidence index](evidence/autonomous-live-reliability/INDEX.md)

The one-shot launcher is prepared for a future owner-operated sample once current provider permission and free 4,096-token use are confirmed. The live benchmark and multi-turn follow-up remain pending. Phase 3 scope was preserved. [Methodology and opt-in command](LIVE_TEST_METHODOLOGY.md)

## Live validation resume · 2026-12-11

BeaverNet's catalog attached the restriction “Not for automation” to `blue/DeepSeek-V4.1-Flash` specifically. The same route note welcomes RP and places limits on bulk processing. This distinguishes allowed interactive RP from the requested Codex-controlled test matrix. A sequence of 15 scripted first-turn resets remains automated even with RP-only prompts and one request in flight. The resumed run made zero live inference requests, performed zero authenticated discovery calls, and incurred zero provider charges. [Exact model listing and upstream note](https://net.beaverai.org/models)

The retained prompt evidence shows identical relative R02/O01 order. The upstream new-chat marker accounts for the absolute offset. That resolves the discrepancy in the archived request comparison. It leaves the cause and live success rate of the historical Nexus omissions unknown. No repair workflow or projection changes were triggered. There are no before/after live responses or live screenshots for this resume. [Request reconciliation](evidence/live-validation-final/ORDER_RECHECK.json) · [Policy and fallback evidence](evidence/live-validation-final/INDEX.md)

The prepared fallback uses DeepSeek's direct Chat Completions API under a separately approved account and budget. The initial 15 trials remain pending. [Fallback configuration and one-shot protocol](LIVE_TEST_METHODOLOGY.md#alternate-provider-path-prepared)

The full regression passed again with 234 Vitest and 22 Playwright tests. TypeScript, architecture boundaries and the production build passed. Vite retained its bundle-size warning. [Current regression log](evidence/live-validation-final/TEST_RESULTS.md)
