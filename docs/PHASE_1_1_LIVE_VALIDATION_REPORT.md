# Phase 1.1 · Supervised NVIDIA NIM validation

**2026-12-10 · One attempt consumed · No response headers received · No retry authorized.**

The first request reached the HTTPS dispatch step. The local deadline expired after 30,007 ms. Connectivity and inference remain unconfirmed. The absence of an HTTP response leaves NVIDIA's receipt, processing and token consumption unknown. No narrative was generated or published.

## Authority and preflight

The owner's supervised instruction superseded the earlier proposed streaming probe, model, cost ceiling and timeout assumptions. Only a single nonstreaming inference to the approved NVIDIA base was in scope. The 30-second deadline came from the application's default profile. No separate connectivity probe was made.

| Check | Evidence |
| --- | --- |
| Model and endpoint | NVIDIA's [model build example](https://build.nvidia.com/z-ai/glm-5-3-flash) and [API reference](https://build.nvidia.com/z-ai/glm-5-3-flash/apireference) list `z-ai/glm-5.3-flash` and `POST https://integrate.api.nvidia.com/v1/chat/completions`. The URL slug differs from the request body ID. Public listing verified. Runtime availability unknown. No fallback model. |
| Free eligibility | The model page offers a free prototype endpoint. NVIDIA's [NIM FAQ](https://docs.api.nvidia.com/nim/docs/product) describes free prototyping for Developer Program members. The owner confirmed free access and no paid fallback for the provisioned key. No billing or account API was queried. |
| Credential binding | No original profile was present. A separate, ignored `.data/nim-validation` root was prepared. The owner provisioned through `scripts/credential.ps1`. Local verification decrypted the DPAPI CurrentUser record bound to the UUID and exact approved base, checked key format and verified the plaintext was absent from profile JSON. Only boolean results were printed. |
| Security | The host rechecks the saved profile before unlock. Public IPv4 selection, pinned address, TLS certificate verification, approved server name and no redirect handling remain in force. No credential was passed as an argument or put in evidence. Debug, TLS key logging and Node override environment checks were clear. Tests cover simulated credential echoes and log-safe diagnostics. These checks cover application output and configuration, without an OS-wide trace audit. |
| Request | Exactly one fixed user message. No chat planner, database, personal characters, history, lorebook, preset, tools, attachments, system prompts or custom sampling parameters. Discovery disabled. A 17-token estimate fits the 512-token input ceiling. Requested output ceiling 128. No model-specific token count claimed. |
| Runner | The prior release lacked a supervised runner. Added [host-only validation](../apps/server/src/nim-validation.ts) with strict profile and prompt checks, an exclusive flushed reservation before dispatch, one short-lived chat permit and no retry path. Before dispatch, 63 headless and 3 browser tests passed, including simulated exact request, quota, echo, reasoning-only and length handling. The corrected post-attempt source is `f43a7fd`. |

Public documentation research was performed separately from inference. No authenticated discovery, account lookup, model listing API call, preliminary network probe, billing lookup or secondary provider request occurred.

## Redacted request

The static input was `Reply with exactly TAVERN_OK.` without quotes or a newline. Its SHA-256 over 29 UTF-8 bytes was `b19904f19e983e140d0acfe3116711f596eac029cdbd7a64a94b78ff8bb03e74`. The exact body below was verified at the mocked transport boundary. The live path used the same projection. No packet capture or raw authentication headers were retained.

```json
{"model":"z-ai/glm-5.3-flash","messages":[{"role":"user","content":"Reply with exactly TAVERN_OK."}],"stream":false,"max_tokens":128}
```

## Observed result

| Measurement | Result |
| --- | --- |
| Inference attempts / retries / discovery calls | 1 / 0 / 0 |
| HTTP status | Unknown. No headers received. |
| Duration | 30,007 ms measured by the runner from generation start, including host preparation and network wait. |
| Response content / normalized text | None received / none emitted. |
| Finish reason | Unknown |
| Provider input, output, reasoning and total tokens | All unknown |
| Estimated input / visible output | 17 / 0. The latter measures bytes visible to the client only. |
| Reasoning field presence | Unknown. No field could be observed without a response. |
| Cost | USD 0.00 permitted and expected under confirmed free prototype access. No charge observed. Actual account ledger unverified. |
| Verdict | Deadline before headers. No successful inference or narrative. |

Original sanitized runner output, preserved before the diagnostic correction follows. `reasoning: false` means the parser saw no reasoning event. It cannot establish the absence of reasoning at the provider.

```json
{"model":"z-ai/glm-5.3-flash","attempts":1,"httpStatus":null,"durationMs":30007,"estimatedInput":17,"estimatedVisibleOutput":0,"usage":null,"reasoning":false,"finish":null,"ok":false,"error":"cancelled","content":null}
```

## Failure classification and fixes

**Observed failure** — the application deadline expired during the network or provider wait. The dispatch counter increments after DNS validation and just before HTTPS request construction. It cannot prove that TCP connected, TLS completed, the body reached the service or the model ran. There is no HTTP evidence of authentication rejection, invalid parameters, quota exhaustion, model unavailability or a provider outage. No retry or extra diagnostic request was used to disambiguate these possibilities.

**Confirmed implementation issue** — the caller and gateway both started 30-second timers. The caller's timeout triggered the cancellation branch. There was no manual cancellation. Removed the duplicate caller timer and left the gateway deadline in control. The corrected runner reports `timeout` and unknown reasoning presence for this pre-header failure. A mocked deadline test checks one dispatch, null response fields and a consumed reservation. The correction was tested offline only. Further diagnosis could add sanitized TCP, TLS and first-header timing before another separately approved attempt.

## Post-attempt regression and isolation

| Command | Result |
| --- | --- |
| `.\tavern.cmd check` | TypeScript and package boundary checks passed. |
| `.\tavern.cmd run build` | Vite passed, 115 modules, 223 ms. |
| `.\tavern.cmd test` | 64/64 Vitest cases passed in 10 files, 2.24 s. |
| `.\tavern.cmd run browser` with installed Chrome | 3/3 Playwright cases passed, 8.8 s. Only a color-setting warning. |
| `git diff --check` | Passed. |

The existing narrative, recovery, cancellation, branch isolation, credential, redirect, reasoning and local session tests passed. Offline test guards remained enabled. The host process exited. The isolated attempt marker was verified consumed. The normal app remains demo-only and neither startup nor the browser issues permits. The encrypted key remains in the ignored validation root under the owner's control. No plaintext credential or local validation data was staged. Do not remove the reservation to retry.

No other provider operations occurred. Only the Tavern checkout, its ignored local validation root and temporary test data were changed. The pre-existing untracked archive was left untouched. No unrelated project was opened for testing, no Phase 2 work began and no push occurred.

## Second validation proposal · Not executed

Requires separate approval. The first reservation stays consumed. Reconfirm free eligibility, model listing and the desired timeout before a new run. Proposed target and model are the same NVIDIA POST and `z-ai/glm-5.3-flash`. Use a fresh, separately scoped authorization for at most one request, zero retries, zero discovery, USD 0.00, a 512-token estimated input ceiling, `stream: true` and `max_tokens: 1024`. The first runner rejects this configuration. No second runner or grant was activated.

Send only this synthetic user message, without the surrounding formatting or a newline.

> At a rainbound ferry inn, play the innkeeper. A traveler asks when the last ferry leaves. Reply in two short sentences, in character, without deciding what the traveler does.

SHA-256 is `5e5e39afedee9aa1ecb36cd251dbfac107ffcbb018b1b992255641c60981e299`. Require HTTP 200, valid UTF-8 SSE, one visible in-character response, a stop finish and a complete `[DONE]` marker. Keep reasoning out of the text. Record sanitized first-byte and first-visible-token timing, final elapsed time, visible output, finish reason, usage and any reasoning presence. Abort on budget uncertainty, unsafe output, unexpected destination, error, malformed frames, deadline or cancellation. Treat reasoning-only, length-limited, empty or truncated responses as failures. Keep all results outside narrative storage.
