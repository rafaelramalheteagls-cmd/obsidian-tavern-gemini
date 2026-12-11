# Phase 3 reliability test methodology

## Provider permission

The approved route is `https://net.beaverai.org/v1` with `blue/DeepSeek-V4.1-Flash`. BeaverNet publishes a shared API and route-specific limits. Its catalog includes upstream personal-use and no-automation restrictions. Generic client documentation did not establish permission to run a scripted comparison against this exact route. This investigation therefore ran zero remote model, discovery and connectivity calls. The initial ceiling of 60 was a ceiling for separately permitted use. [BeaverNet model catalog](https://net.beaverai.org/models) · [Client documentation](https://net.beaverai.org/docs/consumers/quickstart)

## Controlled samples

Each trial starts with Mira Vale, Rowan Reed, their Copper Reach setting, one pinned assistant greeting and the following user text. Reusable revisions and the two actors are the same for every trial. No candidate, discarded alternative, earlier response or hidden reasoning is included.

> I approach Mira and examine the blue lantern. "What does this lantern mean? When does the last ferry leave?"

Original preset SHA-256 `4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3`. Use scope `100000` with T01, T02, T03, T13 and R02 enabled. Baseline configuration uses 32,000 context, requested `max_tokens=4096`, `temperature=0.8`, `top_p=0.95`, with no stop sequences or additional reasoning parameters. The budget estimate and actual request fields are recorded independently. The isolated upstream run uses SillyTavern 1.19.1 at `82b64a45c34facbc98ff4b9f33c067d3ccab6a17` with actual Custom Chat Completion dispatch to loopback. Its local sampling controls set the matching values and the Custom exclude-body option omits the zero penalty parameters that Tavern did not send.

| Case | Compiler | Consecutive same-role policy | Streaming |
| --- | --- | --- | --- |
| A | Tavern Native | Separate | On |
| B | Tavern Native | Merge with blank lines | On |
| C | Tavern Compatibility | Separate | On |
| D | Tavern Compatibility | Merge with blank lines | On |
| E | Pinned SillyTavern | Upstream default for this profile | On |
| F | Tavern Native | Separate | Off |

The offline suite interleaves A, B, C, D and F by fixture outcome through the application compiler, model profile, body hash binding, and production Gateway with simulated HTTPS. E captures five actual outgoing upstream bodies at the loopback mock. The five response fixtures are a complete footer, a missing footer, a length-limited open footer, a malformed close, and HTTP 422. The fake backend determines those outcomes. Other transport faults are exercised in the regression suite. The fixture package carries synthetic response text, normalized metadata and hashes of imported prompt content only.

## Future owner-operated run

The one-shot BeaverNet launcher remains a tool for individually permitted personal roleplay. The exact route states “Not for automation” and disallows bulk processing. A human confirmation alone does not authorize converting the 15-trial study into a scripted or bulk run. [Exact route note](https://net.beaverai.org/models)

Use this only after confirming current personal-use permission, free account eligibility, the exact model, and the 4,096-token output allowance. If current terms or limits remain uncertain, keep the experiment offline. The command prepares a fresh synthetic data root and opens the normal Windows application. It does not dispatch. Each invocation has one exact-body reservation, zero retries, zero discovery and no credential import. The server binds approval to the saved profile, exact projected body and Windows DPAPI credential record. The request timeout is 180 seconds. The shell flags record the owner's acknowledgement. They do not verify pricing or provider terms.

```powershell
.\scripts\start-reliability-owner.ps1 -Scenario A `
  -Reference '.\references\Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json' `
  -ConfirmedFree -ConfirmedOwnerUse
```

1. In the paired application, open **API Connections**, verify the exact model and destination, provision the key using the masked credential field, and select the trial profile. The credential remains bound to that isolated profile. Keep it outside chats, logs, command lines and environment variables.
2. Return to **Third bell** and enter the exact synthetic message above. Select **Review prompt**. Check the endpoint, model, sampler fields, `max_tokens`, streaming, one greeting and one user message, and the reviewed request fingerprint. Send only via **Authorize & send once**. The consumed reservation survives restart and the app returns to demo after the terminal result.
3. Save the default diagnostic or, for this synthetic trial, explicitly opt in to the visible-content export. Use **Inspect last attempt** or **Inspect failed attempt**. Record the provider-returned model when available. Keep any 429 or `Retry-After` outcome separate. Stop on authentication failure, quota exhaustion, unexpected billing risk or provider refusal. No retry or provider substitution is automatic.
4. Count application dispatches, HTTP/terminal success, visible response, structural success and optional recovery separately. Inspect opening World State, narrative, exact Nexus delimiters and field order, all three enabled footer trackers, expected closing World State, invalid extra trackers, and apparent truncation. Compare the raw response with the parser and rendered view. Review player agency and narrative continuity independently. Report both the numerator and denominator. Five independent generations per scenario are exploratory. Report uncertainty and document any unexecuted case.

The launcher prepares A, B, C, D or F one trial at a time. E is available in the offline reference capture. A live upstream comparison needs verified permission and its own credential-safe authorization. Any later multi-turn, Regenerate, Alternative, Swipe, Continue, Impersonate and cancellation check uses a separately reviewed policy and the application controls. Existing Native Continue can preserve the accepted prefix and complete a footer when the pinned contract permits. Treat that second inference as recovery, keep the original revision, and exclude recovered replies from first-pass results.

## Alternate provider path prepared

DeepSeek's direct API documents programmatic use of `https://api.deepseek.com/chat/completions` with `deepseek-flash`, which currently serves DeepSeek-V4.1-Flash-1017. It is a billed API and a different serving route. Account, endpoint and spending authorization remain pending. Using it would test whether the two prompt projections and the pinned reference affect Nexus completion on that deployment. It would leave BeaverNet's backend behavior unverified. [DeepSeek API quickstart](https://api-docs.deepseek.com/) · [Model version and pricing](https://api-docs.deepseek.com/quick_start/pricing/)

| Live resume case | Setup | Initial trials |
| --- | --- | ---: |
| A | Tavern Native with consecutive messages kept separate | 5 |
| B | Tavern Native with consecutive same-role messages joined by a blank line | 5 |
| C | Pinned SillyTavern 1.19.1 at `82b64a45c34facbc98ff4b9f33c067d3ccab6a17`, its verified separate projection | 5 |

1. After explicit approval of the alternate endpoint, account and spend, use the existing synthetic Copper Reach fixture, original preset hash, Native session pin and scope `100000`. Prepare independent sessions with one greeting and one original user turn. Select and freeze one credential-bound profile per approved route. For Tavern use the existing API Connections masked provisioning and exact Gateway approvals. For C use a disposable pinned upstream instance with an independently approved host-side credential and exclusively authorized outbound route. Keep the existing offline capture harness loopback-only. If protected credentials, routing or evidence cannot be maintained for C, record it as unavailable.
2. Review the same requested fields across all three cases. Use a local 32,000 context budget, `max_tokens=4096`, `stream=true`, `temperature=0.8`, `top_p=0.95`, no tools, no explicit reasoning controls and no stop strings. Require `[DONE]`, a valid finish reason and visible text. Keep provider-exposed reasoning separate and transient reasoning display off. DeepSeek documents default thinking, with temperature ignored and Top P floored at 0.95 in that mode. Record those effective semantics and the provider-reported model separately from the serialized body. Its last SSE chunk can contain both usage and a finish without a visible delta. [Chat Completions request and stream contract](https://api-docs.deepseek.com/api/create-chat-completion/)
3. Start with one reviewed A request to check account and transport behavior before the remaining trials. Count it toward A and the 60-request ceiling. Interleave the rest as B, C, A, rotating the next case only after the preceding request finishes. At published peak uncached rates, an estimate using 32,000 input and 4,096 output tokens per request is about USD 0.22 for 15. The local context estimate does not cap billing. Review the account’s spending controls and confirm the authorized amount before sending. Stop on authentication errors, quota or billing risk, unexpected parameters, refusal or a rate limit. Respect any reported `Retry-After` and leave retries disabled. [Model pricing](https://api-docs.deepseek.com/quick_start/pricing/) · [Rate limits](https://api-docs.deepseek.com/quick_start/rate_limit/)
4. For each permitted attempt, retain the operation, exact request hash, requested and known effective fields, HTTP status, duration, terminal evidence, finish reason, safe numeric usage and the extracted synthetic response. Compare the exact visible response with the parsed and rendered OMP. The safe export identifies transport and absence. The explicit visible export is for this synthetic fixture only. A conclusive `stop` with an independently verified provider-visible response lacking the required Nexus establishes omission for that attempt. If only Tavern’s extracted text is available, record the observed omission and leave provider-versus-extraction attribution open. Length, missing terminal evidence, and parser or renderer mismatches require separate classifications.
5. Keep changes to O01/R02 or footer recovery contingent on measured evidence. The present archive validates relative order in the pinned corpus. Preserve the original visible narrative and immutable provenance if a later deliberate footer repair is justified. A repair uses a separate explicit approval and is accounted for separately from first pass.

The existing BeaverNet launcher remains fixed to BeaverNet. This path uses existing Tavern UI, Gateway and capture fixtures with separately configured authorization. No alternate endpoint was called during preparation.

[Investigation findings](PHASE_3_AUTONOMOUS_LIVE_RELIABILITY_REPORT.md) · [Evidence and reproducibility](evidence/autonomous-live-reliability/INDEX.md)

## Multi-model BeaverNet validation

The next investigation uses the same Copper Reach fixture. Its authorization is route-specific. The protected `GET /v1/models` inventory is checked against the public model cards. A model needs confirmed route eligibility and sufficient context and output before it can be added to the explicit allowlist. The Blue DeepSeek automation restriction still applies. [Multi-model report](PHASE_3_MULTI_MODEL_LIVE_VALIDATION_REPORT.md)

The Windows launcher `scripts/beavernet-live-matrix.mts` uses a separate synthetic data root. It reuses the existing credential binding in a local encrypted record and the normal server's direct generation and Inspector endpoints. `preflight` compiles the exact requested shape without reserving or dispatching an inference. Each live trial checks the output contract and request fields before writing a reservation. The experiment serializes requests, persists cooldowns and reservations across process restarts, and has no automatic retry. An unresolved reservation stops subsequent dispatch pending manual reconciliation.

Screening uses three initial requests per route with only the pinned greeting in history. This report calls the Native separate and grouped projections A and B. Here C refers to the live pinned SillyTavern comparison, corresponding to offline case E above. `wireVisibleSha256` compares provider-visible content against the extracted response when the exact bytes may be safely hashed. Separate reasoning fields are excluded. Availability of a wire digest does not establish terminal validity. A complete structural result requires both successful transport and the expected OMP elements. Semantic checks remain independent of both.
