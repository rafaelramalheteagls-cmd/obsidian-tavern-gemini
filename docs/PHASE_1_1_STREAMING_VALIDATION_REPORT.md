# Phase 1.1 · Supervised NVIDIA NIM streaming validation

**2026-12-10 · Passed for one synthetic request.** NVIDIA returned HTTP 200 and a complete UTF-8 SSE response with visible dialogue, an observed reasoning signal, `stop` and `[DONE]`. The run took 93.496 seconds. Instruction adherence passed separately. Both authorizations are consumed. Live access is disabled.

## Scope and preflight

The requested model was `z-ai/glm-5.3-flash`. NVIDIA's [build example](https://build.nvidia.com/z-ai/glm-5-3-flash) documented the exact model ID and a free prototype endpoint. The [API reference](https://build.nvidia.com/z-ai/glm-5-3-flash/apireference) documented the POST destination and SSE terminator. The [NIM FAQ](https://docs.api.nvidia.com/nim/docs/product) confirmed free Developer Program prototype access. The owner had confirmed free access without paid fallback for this same key. Its encrypted record predates the first reservation. Local preflight verified Windows DPAPI decryption, destination and profile binding, clean metadata and disabled debug overrides. No credential, raw header or reasoning body appears in this report.

One inference POST to `https://integrate.api.nvidia.com/v1/chat/completions` was authorized and attempted. Zero retries, discovery calls, account queries, extra provider calls or connectivity probes. Public documentation review was separate. The permitted and expected cost was USD 0.00. No charge was observed. The account ledger was not queried.

The host validated the original saved profile and its consumed reservation, created an independent `second-nim-streaming.lock` with exclusive creation and flush, and used a new one-operation permit. The 180,000 ms gateway deadline and 1,024-token output limit applied to this in-memory snapshot only. The saved profile and first reservation remained unchanged. The host revalidated the binding before unlock. The gateway retained public IPv4 checks, address pinning, TLS certificate and host checks, redirect refusal, cancellation, response limits and the strict `done` terminal policy.

## Exact synthetic input

> At a rainbound ferry inn, play the innkeeper. A traveler asks when the last ferry leaves. Reply in two short sentences, in character, without deciding what the traveler does.

The UTF-8 SHA-256 `5e5e39afedee9aa1ecb36cd251dbfac107ffcbb018b1b992255641c60981e299` was independently recomputed from the [previous report](PHASE_1_1_LIVE_VALIDATION_REPORT.md) and matched the runner. The request contained only the model, this one user message, `stream: true` and `max_tokens: 1024`. No planner, story, system prompt, preset, card, memory or attachments entered the request.

## Measured timeline

All elapsed times are milliseconds from the start of gateway generation, including host credential preparation. These are application and Node event observations on a monotonic clock. No separate probe or packet capture was used.

| Observed milestone | Elapsed ms | Meaning |
| --- | ---: | --- |
| DNS lookup started | 209.38 | Host entered IPv4 resolution |
| DNS lookup returned | 226.16 | Lookup duration 16.78 ms |
| TCP connected | 242.24 | Socket connect event |
| TLS handshake complete | 466.22 | Secure connection event |
| Request body written locally | 466.56 | Client finish event, no proof of provider receipt |
| Response headers | 86,962.56 | HTTP 200 |
| First response body byte | 87,121.96 | First body data callback, distinct from header arrival |
| First valid SSE JSON event | 87,122.29 | Fatal UTF-8 decoding and JSON frame parsing succeeded |
| First exposed reasoning signal | 87,139.99 | Presence only, payload discarded |
| First visible narrative token | 93,032.85 | First nonblank normalized text delta |
| Terminal finish reason | 93,495.26 | Choice 0 ended with `stop` |
| SSE terminal marker | 93,495.28 | `[DONE]` observed |
| Normalized stream complete | 93,495.80 | All required completion evidence present |
| Overall duration | 93,495.98 | End of gateway iteration |

The interval from the local write to headers was **86.496 seconds**. Another 5.893 seconds elapsed between the first reasoning signal and visible prose. The previous 30-second deadline would have expired before headers on this sample. The [first attempt](PHASE_1_1_LIVE_VALIDATION_REPORT.md) remains an inconclusive pre-header timeout. Neither run identifies the server's internal queue time, processing start or network contribution. The first visible delta is an application observation and may contain multiple model tokens.

## Exact normalized visible response

> "Last ferry crosses at sundown — Captain won't run the river after dark, rain or no. That's a good two hours yet, so there's no harm in a hot bowl of stew first."

**Transport and normalization passed.** One HTTP 200 stream produced valid UTF-8 SSE and nonempty normalized content. Reasoning presence was detected separately. The visible response contained neither reasoning markup nor a credential echo. The finish reason and marker both arrived before normalized completion. No alternate EOF rule was applied.

**Instruction adherence passed.** The innkeeper gives a departure time, stays in character for two sentences and offers stew without choosing the traveler's action. The reference to two hours is an invented detail within the synthetic scene. Brevity is a qualitative judgment.

| Token measure | Result |
| --- | --- |
| Estimated input | 65 of 512 allowed |
| Requested maximum output | 1,024 |
| Estimated visible output | 55 |
| Provider input, completion, reasoning and total | Unknown. The gateway emitted no usage event. |

The deterministic UTF-8 estimator counts visible content separately from framing. It cannot measure hidden reasoning or establish actual billed tokens. The reasoning signal records neither the source field name nor the number of reasoning tokens.

## Post-validation checks

| Check | Result |
| --- | --- |
| Before dispatch, `.\tavern.cmd check` and `.\tavern.cmd test` | Types and package boundaries passed. Vitest 74/74 in 11 files, 2.56 s. |
| After dispatch, `.\tavern.cmd check` | TypeScript and boundary checks passed. |
| `.\tavern.cmd run build` | Vite passed, 115 modules, 236 ms. |
| `.\tavern.cmd test` | 74/74 across 11 files in 2.33 s. All 64 pre-existing cases retained. |
| `.\tavern.cmd run browser` with installed Chrome | 3/3 passed in 9.6 s. Informational color warning only. |
| Reservation and source checks | Both files held `reserved`. The first SHA-256 was unchanged. No validation root files tracked. No web or startup caller. |

The ten added mock cases cover eligibility, transport ordering, pre-header timeout, reasoning-only output, incomplete SSE, length, invalid UTF-8, TLS rejection, rate limiting and credential echo. The exact mock body and single-use behavior were asserted. Existing narrative, recovery, cancellation, isolation, local session and browser tests passed. These checks used offline guards.

The validation root contained one JSON profile file, one DPAPI record and two lock files. No SQLite database was opened by the runner. Normalized text stayed outside narrative state. The supervised process exited, the permit was consumed and the UI remains locked. The credential remains encrypted under the owner's control. No leakage was observed in the sanitized output, diagnostics or tracked changes. This scope excludes OS-wide forensic logging and provider-side retention. No unrelated projects or the pre-existing archive were modified. No push or Phase 2 work occurred.

## Commit history

| Commit | Scope |
| --- | --- |
| `f43a7fd` | First supervised runner and corrected deadline classification |
| `b50fbf0` | First attempt evidence and proposed synthetic scenario |
| `e710aee` | Validated and executed streaming runner, diagnostics and ten offline cases |

The final report-only commit follows `e710aee`. Its identifier is available with `git log -1 --oneline -- docs/PHASE_1_1_STREAMING_VALIDATION_REPORT.md`.

## Proposal for interactive Tavern testing · Pending separate approval

1. Use the actual paired web interface in a fresh owner-only test root with a synthetic story and disposable browser profile. Keep the normal service locked. Require a third, independently scoped host grant and reservation. Never expose the key or grant to the browser.
2. First perform an offline dry run of the full web flow. Inspect the complete compiled message list including any system and scene text. Approve its hash, model, exact destination and budget before enabling one send. Prevent edits or stale state from changing the approved payload.
3. Proposed limits are one streaming POST, no retries or discovery, 512 estimated input tokens, 1,024 requested output tokens, a 180-second overall deadline and USD 0.00 subject to renewed free eligibility. Disable duplicate send, alternatives and regeneration for that grant.
4. Show waiting time and a working Stop control during the long pre-header interval. Exercise cancellation with mocks. On the authorized live turn, inspect visible streaming, reasoning isolation, final selection and persistence only in the disposable story. Require HTTP 200, valid SSE, visible prose, `stop` and `[DONE]`. Never publish partial or cancelled content.
5. Return to demo-only mode immediately after completion or failure, verify the spent grant cannot be replayed, inspect sanitized evidence and rerun offline regressions. No interactive live test or activation was performed in this phase.
