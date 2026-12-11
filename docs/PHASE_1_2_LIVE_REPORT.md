# Phase 1.2 · Owner interactive validation

**Passed for one owner-operated request.** The assistant reply was accepted and survived reload. Demo mode is active and the one-use reservation is consumed.

2026-12-10 · Windows · Prepared on commit `534ebc0`. This report separates owner observations, local server evidence and unverified provider details.

## Preflight

The owner confirmed that `blue/DeepSeek-V4.1-Flash` was available, permitted a 1,024-token response and was free for this account. The [BeaverNet model directory](https://net.beaverai.org/models) listed the ID. The [developer quickstart](https://net.beaverai.org/docs/consumers/quickstart) describes bearer authorization and the 512-token anonymous ceiling. Account-specific cost and output allowance relied on the owner’s confirmation. There was no discovery, account API call or billing lookup.

The existing isolated root `.data\beaver-preview` contained the single empty “Lantern crossing” conversation. The Windows workflow `.\tavern.cmd start open` opened the local app at `http://127.0.0.1:50252` and confirmed browser pairing. The owner used the Windows protected prompt and reported an encrypted record. The local check confirmed DPAPI decryption, the expected credential format, matching profile binding and absence of the key in profile JSON. No credential or authorization header was included in the report.

## Request scope

| Setting | Reviewed value |
| --- | --- |
| Destination | `POST https://net.beaverai.org/v1/chat/completions` |
| Model | `blue/DeepSeek-V4.1-Flash`, required bearer, streaming |
| Token limits | 114 estimated input, 512 input ceiling, 4,096 context, 1,024 maximum output |
| Time and cost | 180 seconds, USD 0.00 maximum |
| Operations | One owner click at most, zero discovery, no automatic retries |
| Completion policy | Visible narrative, stop and complete `[DONE]`. Separate reasoning discarded and literal think spans filtered. |

The [complete synthetic request](PHASE_1_2_REPORT.md#12-exact-proposed-beavernet-validation-configuration) was recompiled without dispatch. The messages and projected body matched the two compact UTF-8 SHA-256 values from that report.

- Messages — `19be0dc36ec5bc9aa7694a5334ee36ae7b71e0cc1e3833ce6b0f491e782d04ab`
- Request body — `3cdfaefe4cb0e5ec15663ba8e66e9df5ecc96d7a0a02c1702f99d6203c94563d`

The inspector now displays both hashes. The isolated root restricts confirmation to the reviewed profile and body, refuses discovery and reserves a single attempt before network access. The normal application remains responsible for generation. No standalone inference runner or automated interaction with the community endpoint was used. Only synthetic character and lore text was included in the reviewed messages.

## Offline preparation

TypeScript, package boundaries and Vite build passed. The original 86 Vitest cases and five Playwright tests were retained. An additional offline case verifies the one-attempt restriction and rejection after restart. A browser assertion verifies the displayed body digest. Before the manual step, 87/87 headless tests and 5/5 browser tests passed.

## Manual result

The owner reported completing the single manual send in the web interface and verified the result after one reload. No assistant action initiated inference. The protected local summary recorded the following values.

| Measurement | Result |
| --- | --- |
| HTTPS dispatch attempts | 1 |
| HTTP response | 200 |
| Elapsed time | 4,512 ms from the local dispatch handler's timing point to response finalization |
| Reasoning signal | Observed |
| Nonblank normalized text chunks | 112 |
| Application result | `accepted` |
| Automatic retries / remote discovery | 0 / 0 |
| Actual billed cost | USD 0.00 expected under owner-confirmed eligibility. No independent billing check. |
| Actual token counts | Not captured in the allowlisted summary. Chunk count is not token usage. |

## Acceptance criteria

| Criterion | Finding and source |
| --- | --- |
| Responsiveness and elapsed display | Owner confirmed responsive controls and a normally advancing timer. No frame-rate or clock-accuracy measurement was made. |
| Narrative streaming | Owner confirmed progressive text. The server recorded 112 nonblank text chunks. |
| Reasoning separation | The server observed a reasoning signal. The owner saw no reasoning in the visible reply. No literal think or reasoning tags were found in the isolated SQLite file. |
| Character and lore | The owner confirmed that Mira explained the blue lantern as marking the ferry crossing after dusk. No verbatim response is reproduced here. |
| Terminal validation | The server recorded HTTP 200 and `accepted`. Under the pinned streaming policy, [normalization](../packages/provider-gateway/src/index.ts) requires a complete `[DONE]` marker and ended choices. The [generation service](../apps/server/src/generation.ts) automatically publishes only complete visible stop results. Terminal evidence is inferred from these enforced checks. No raw SSE transcript was retained. |
| Persistence | The owner reloaded and confirmed the accepted reply remained visible. |
| Credential safety | The owner observed no credential exposure. Exact UTF-8 and UTF-16LE key scans of the isolated profile, scope, sanitized result and SQLite file found no match. No account-wide, OS-wide or remote retention audit was performed. |
| Single dispatch | The local transport counted one attempt and received one HTTP 200 response. No replay or retry was requested. No claims are made about internal upstream routing. |
| Disabled state | The owner review and host permit were consumed. The exclusive local reservation remains spent across restart. The saved selection was verified as `demo`. No persistent live mode was enabled. |

The encrypted BeaverNet record remains in the owner's isolated data root. No key was copied to the report. The one-use lock should remain in place. The previous NVIDIA reservations both retained their recorded SHA-256 and the prior validation reports were unchanged.

## Post-attempt offline verification

| Check | Result |
| --- | --- |
| `.\tavern.cmd check` | TypeScript and package boundaries passed. |
| `.\tavern.cmd test` | 12 files, 87/87 Vitest cases passed in 3.01 s. |
| `.\tavern.cmd run browser` | 5/5 Playwright tests passed in 13.3 s. Installed Chrome, one worker, informational color warning only. |
| `git diff --check` | Passed. No validation data files tracked. |

Regression tests used default-deny networking, temporary roots, local mocks and synthetic credentials. No further community-network operation was performed. Changes remained in the Tavern checkout and isolated data root. The pre-existing untracked archive was left alone. No Phase 2 work or remote push occurred.
