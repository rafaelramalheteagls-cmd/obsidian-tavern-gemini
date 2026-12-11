# Phase 3 final recovery validation

December 11, 2026. The live Complete Trackers request reached BeaverNet and returned **HTTP 403**. The request produced no visible response and no recovery revision. Tavern kept the original selected reply and the investigation stopped on the permission result. The automatic local repair preference and explicit recovery workflow were verified offline.

## Scope and route verification

The baseline is implementation `07d69f10315e7f60912bf6f3e97014907ca06a34` and evidence `ddfb254eed3ccecc81fc91a382ee2ee523627d8d`. This pass used only the exact `iamroot/Qwen4-35B-A3B-Unbound-FP8` route on `https://net.beaverai.org/v1`. The owner directly approved up to five sequential free recovery requests with the existing protected credential. The runner uses the original ledger and enforces one in-flight request, at least ten seconds between completions and subsequent starts, and zero retries. It stops on permission failure or budget exhaustion. The previous screening and comparative samples were retained. [Baseline live report](PHASE_3_MULTI_MODEL_LIVE_VALIDATION_REPORT.md)

The public model card resolved the exact routing string to `iamroot/vllm8002-vision/Qwen4-35B-A3B-Unbound`. It advertised 1,048,576 context, streaming, usage, no route-specific output cap, 10 requests/minute per key, and one shared concurrent slot. Its usage note did not prohibit these API-based synthetic requests. The card displayed “No live data” in its health section, so the listing established route registration and advertised capabilities. The free community API and prior approved account configuration established the intended zero-cost path. There was no separate authenticated discovery request. [Exact model card](https://net.beaverai.org/models?model=iamroot%2Fvllm8002-vision%2FQwen4-35B-A3B-Unbound) · [Client quickstart](https://net.beaverai.org/docs/consumers/quickstart) · [BeaverNet service](https://net.beaverai.org/)

## Live attempt 26

A fresh isolated Native branch was seeded with the exact provider-visible text from trial 22. Its SHA-256 was `c08f8bb54df035fb8b02794e320b74a1995bca08e3e60b864b703ce17637c92f`. The earlier trial remained discarded in the original branch. The runner checked the actual application request from the **Complete Trackers** button before allowing the loopback dispatch through the host. Only the scoped Continue grant could dispatch. The selected prompt asked for the missing Nexus and excluded new narrative, commentary, an opening World State and a closing World State. It left the original prompt and character history available as evidence for the tracker values. The Gateway bound the exact projected body to the protected credential and destination.

| Evidence | Result |
| --- | --- |
| HTTP / terminal | `403` / `permission`. Gateway dispatches 1. |
| Request fingerprint | `cdf84ccaa1442cc23761650cdcf29949d0b09b613f4f5a37f9884eeb1addbbdf`, exact match between UI preflight and dispatched attempt. |
| Effective request | Streaming, 4,096 maximum output, 32,000 local context budget, temperature `0.8`, top P `0.95`. |
| Timing | 2,118 ms at the application/Gateway boundary. |
| Finish, usage and visible payload | No finish reason, usage or provider-visible text. Wire-versus-extracted content comparison is unavailable. |
| Narrative integrity | Original reply remained byte-identical and selected. The historical trial 22 alternative was still discarded. |
| World and publication | No existing tracker fields changed. No new response revision, tracker record, memory or world mutation. |
| Actual-attempt Inspector | Redacted export retained operation, attempt ID, request fingerprint, settings, dispatch count, HTTP status and terminal outcome. |
| Accounting | 0 successful live recoveries, 1 unsuccessful permission outcome, 0 retries and 0 additional authenticated calls. The study total is 26 inference requests. |

The provider response did not establish whether the permission rejection was route-, account-, credential-, or policy-specific. This live attempt exercises the application request path and safe failure handling. It provides no evidence about whether the route would generate a valid recovery payload. No substitute route was contacted, and the isolated test root returned to Offline demo with its grant revoked. [Sanitized attempt evidence](evidence/phase-3-final-recovery/live-attempt-26.json)

## Automatic local repair

- A fresh empty installation defaults to automatic tracker formatting repair. Existing saved preferences are preserved. Existing workspaces without an explicit setting keep the earlier manual behavior. The setting is exposed in Appearance, in English and Brazilian Portuguese.
- For accepted Native Normal, Regenerate, Continue and explicitly accepted alternatives, Tavern applies the existing deterministic Continuity repair only when the delimiters can be repaired unambiguously and the complete OMP validates. The accepted raw revision, its provider attempt and the derived repaired revision are stored together. Only the validated repair becomes the selected head, with a single publication transition. The original remains in the swipe history and can be opened from the repair indication later in the conversation.
- A proposal stays untouched until acceptance. Discards, drafts, cancellations, partial acceptance and failed repair checks leave their existing behavior intact. The local repair does not call a provider, add tracker values or change narrative bytes. Raw provider-visible output can still be inspected from the original attempt when the repair is retained.
- **Complete Trackers** still requires explicit action and a Continue grant. A mocked valid completion preserves surrounding text and adds only the approved structured blocks. A mocked invalid response or cancellation retains the original selection. Persisted recovery provenance identifies the original and repaired revisions. The live 403 prevented successful end-to-end provider verification of this workflow.

## Preset recommendation

The independent Obsidian Preset should illustrate two separate `<obs_memory>` wrappers in its T13 Continuity example, each with its own ordered `Fact`, `Source` and `Relevance` fields. The live corpus showed repeated record fields under a single wrapper and surplus opening wrappers. This proposed prompt change was not tested. The reference preset and external projects were outside the write scope.

## Verification and evidence

| Check | Result |
| --- | --- |
| Application TypeScript and standalone runner typechecks | Passed. |
| Dependency boundaries | Passed. |
| Production build | Passed with the Vite bundle-size advisory. |
| Vitest | 246 passed in 34 files, zero failed or skipped. |
| Playwright | 22 passed, zero failed or skipped. Executed after Vitest with loopback-only browser traffic. |

All 240 Vitest and 22 Playwright baseline cases were preserved. The expanded browser fixture initially reached its configured context limit while adding the repair cases. Its fixture profile now uses the existing 8,192-token loopback capacity, and the complete suite was rerun. The reference file still hashes to `4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3`. The implementation is local commit `247d66a380e6ec1225e2d9e2fb9944956107bec7`. The review archive records the separate evidence commit in `LOCAL_COMMIT.txt`.

[Commands and results](evidence/phase-3-final-recovery/offline-checks.txt) · [Application screenshots and reproduction index](evidence/phase-3-final-recovery/INDEX.md) · [Phase 3 assessment](PHASE_3_FINAL_ACCEPTANCE.md)
