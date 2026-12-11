# Phase 3 multi-model live reliability validation

December 11, 2026. This study uses synthetic roleplay at the Copper Reach ferry inn and the unchanged Obsidian v0.9.9.7 Epistemic Integrity Universal preset, SHA-256 `4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3`. The starting review was `c107adbc0a44c6e7f494778215af9044158b629f`, with runtime `8834180d525b56acbeec8f2491de6725c91f6d9a`.

Twenty-two of 25 live requests completed with visible output. Seven of 19 independent trials passed the first-pass OMP contract. The completed streams confirmed a recurring Continuity delimiter error and one whole-Nexus omission on a later alternative. The two recovery controls preserve the original response. Ten deterministic repairs succeeded on live replies with zero additional requests. Explicit completion of missing content was verified offline.

## Discovery and route eligibility

One authenticated `GET https://net.beaverai.org/v1/models` returned HTTP 200 in 1,970 ms. The Gateway received 32 rows and retained 25 with safe identifiers and bounded public metadata. Seven rows were omitted by the redaction filter. Four retained identifiers contain spaces and cannot be configured verbatim in the current Tavern profile. The evidence inventory records advertised context, output and anonymous limits where reported. A `null` output cap means the catalog row supplied no provider-specific cap. An absent field means it could not be verified from that row. Runtime model availability and output correctness require inference evidence. [Model catalog](https://net.beaverai.org/models) · [Consumer quickstart](https://net.beaverai.org/docs/consumers/quickstart)

| Route | Classification for this validation | Catalog limits and decision |
| --- | --- | --- |
| `iamroot/Qwen4-35B-A3B-Unbound-FP8` | Eligible, screened | Exact alias of `iamroot/vllm8002-vision/Qwen4-35B-A3B-Unbound`. 1,048,576 context, no advertised route output cap, 10/min, 100/hr, 1,000/day. Applied 10 s after completion. |
| `iamroot/GLM-Steam-320B-A18B-v2` | Eligible, screening only | Exact alias of `iamroot/vllm8000-reasoning/GLM-Steam-320B-A18B-v2`. 400,000 context, no advertised route output cap, 4/min, 100/hr, 1,000/day. Applied at least 60 s after completion, plus longer provider requirements where reported. |
| `Sheer/Qwen4-35B-A3B-Unbound-Q8` | Eligible, selected for screening | 304,128 context, no advertised route output cap, 10/min, 1,000/day. Applied 10 s after completion. The public route note prohibits illegal activity. |
| `Cgg507/qwen4-35b-a3b` | Eligible reserve | 200,000 context, no advertised route output cap. Public card requests feedback. |
| `Cgg507/cydonia-24b` | Eligible reserve with bearer | 32,000 context and 8,000 output. The documented anonymous ceiling is 512. |
| `zeroxjason/TheDrummer/Orion-26B-A4B-v1.1` | Eligible reserve with bearer | 65,536 context and no advertised route output cap. Public note requires a key. |
| `blue/DeepSeek-V4.1-Flash` | Automated inference explicitly prohibited | The previous exact card stated “Not for automation”. The current route describes personal use and excludes bulk processing. Excluded throughout. |
| `kay/wicked-stuff-26b-a4b-v3.0` | Permission or effective budget unconfirmed | Public note restricts purpose to RP and describes retention of traces and a 20,000-token uncached limit. Held out pending suitable documented limits. |
| `Shizukani/koboldcpp/debug-Gemma-4-E2B-it-ARA-Abliterated.i1` and `Davizig10jojo/mradermacher/S5-nano-uncensored-GGUF:IQ4_XS` | Insufficient context | 16,384 and 8,192, respectively. The 25,600-context Meus Artis Kobold route also falls below this study's configured budget. |
| Other retained rows | Unscreened | Listed with available limits in `discovery.json`. Automated use and equivalent sampling were not established for the unchosen routes. |

BeaverNet publishes API use for scripted clients and applies model-specific terms. The selected router cards allow the required context and output, with no automation prohibition visible for the approved synthetic RP requests. The owner confirmed use of the existing free credential. No paid endpoint, account change, fallback provider or automatic substitution was configured. The public catalog lookup was unauthenticated and separate from the models call. [BeaverNet service](https://net.beaverai.org/) · [Exact model catalog](https://net.beaverai.org/models) · [Community API reference](https://github.com/Pasta-Devs/Marinara-Engine/blob/main/docs/connections/providers-reference.md)

The local Laboratory implementations were read in place. The Desktop `nativeSillyTavern.ts` uses a 60,000 ms minimum on BeaverNet and `queueManager.ts` honors longer numeric or date `Retry-After` values. The CLI notes a 120-second fallback when the provider supplies no delay. The Tavern ledger measures its 60-second guard from terminal completion and applies `Retry-After` across the study routes. The two automatic approval rejections occurred before dispatch because the reviewer could not verify the attachment. Screening started after the owner directly approved all three exact routes. The owner separately confirmed A/B and application follow-up on either eligible Qwen route.

## Request and evidence contract

Each screening and comparative Normal request used a new session with the pinned greeting, Mira Vale, Rowan Reed, and the exact Copper Reach user message in [the methodology](LIVE_TEST_METHODOLOGY.md). The exact-body preflight checked the Native OMP contract, T01/T02/T03/T13, 4,096 requested output, `temperature=0.8`, `top_p=0.95`, streaming, and absence of explicit reasoning parameters and stop strings. The local context budget was 32,000. The original reference enabled R02. The same endpoint, protected Windows credential and Provider Gateway were used throughout. Synthetic sessions were stored in a distinct local data root.

The evidence distinguishes reservations, observed Gateway dispatches, terminal transport, OMP structure and semantic review. A successful complete transport requires HTTP 200, the configured SSE terminal evidence and an ordinary `stop` with visible content. A `length` finish, 429, rejection or timeout remains a separate outcome. The raw-visible digest covers concatenated provider `content` fields where it can be safely calculated. Matching the extracted digest establishes byte equality for those fields. Provider-exposed reasoning text is excluded. Fictional `<obs_mind>` fields in the actual roleplay are visible tracker output. Provider-reported reasoning token counts and presence flags are recorded separately.

## Comparison and findings

| Cohort | Inference | HTTP 200 | Complete transport | First-pass valid Nexus and OMP | Median complete latency |
| --- | ---: | ---: | ---: | ---: | ---: |
| Screen · iamroot Qwen FP8 | 3 | 3 | 3 | 2 | 10.154 s |
| Screen · iamroot GLM Steam | 3 | 3 | 2 | 2 | 58.721 s |
| Screen · Sheer Qwen Q8 | 3 | 3 | 1 | 0 | 28.953 s |
| A · iamroot Qwen Native separate | 5 | 5 | 5 | 1 | 9.645 s |
| B · iamroot Qwen Native grouped | 5 | 5 | 5 | 2 | 9.742 s |
| C · pinned SillyTavern live | 0 | — | — | — | — |

The iamroot Qwen FP8 route had complete transport in 3/3 screening attempts and faster complete responses than the other routes. GLM was held to its three screening slots. The measured gaps from the prior completion to the next reservation were 60.081 s and 60.085 s. Trial 5 returned headers with HTTP 200 and timed out reading the body at 180.069 s with no visible text, finish or completion. Sheer trials 7 and 8 reached Tavern's local response limit before a valid terminal event. Their exact size-limit subtype was unavailable from that capture. Trial 9 completed and exposed the same malformed Continuity framing seen on the iamroot route. No HTTP 429 was observed in screening.

A sent 55 `system`, one `assistant` and one `user` message. B sent two `system`, one `assistant` and one `user` message. Every A request used fingerprint `e15eff0c6c8224f28af3ad10dd4ea7e17df4ccba5720b5a2c3c71da88b27b168`, with 13,578 estimated input tokens. Every B request used `ce59539435277d5d2a940e6f18034e72ca2b89532da69ff9e5afdf1f787fda46`, with 13,384 estimated input tokens. The canonical message fingerprint remained `5a4908903c89313d5bdf285d59edbbe12279e2fd1b969f106fc3f97e2fffaf2e`. Exact wire and extracted visible text matched for all ten. The two groups share the same failure family. These five-sample cohorts were sequential and cannot justify a projection default change.

The prior isolated upstream evidence used SillyTavern 1.19.1 at `82b64a45c34facbc98ff4b9f33c067d3ccab6a17`. It captured five actual upstream POST bodies to a loopback fixture, each with 56 `system`, one `assistant` and one `user` message. Copper Reach R02 precedes O01 in both applications and the Nexus declarations match. The upstream body contains an additional `Start a new Chat` system marker. The model samples in this report do not establish that the marker affects output. Upstream case C remains unavailable because the pinned upstream runner has only a loopback mock path and no independently bound live host relay. The protected key stayed in the Tavern host. [Prompt comparison](SILLYTAVERN_PROMPT_PARITY_REPORT.md) · [Prior Copper Reach evidence](evidence/autonomous-live-reliability/INDEX.md)

Tavern's first confirmed structural failure occurred in a complete Qwen HTTP 200 response. The provider put three `Fact`, `Source`, and `Relevance` records inside one `<obs_memory>` wrapper. The wire and extracted SHA-256 matched. The parser reported `unexpected-field` on the extra records. This is a provider-visible delimiter violation. It is separate from requests that might truncate or omit an entire Nexus.

Across the 16 complete independent transports, all had a Nexus wrapper. Seven passed the full OMP contract. The nine structural failures were Continuity framing problems. The observed forms were repeated complete field runs inside one wrapper and a surplus opening `<obs_memory>` delimiter before already delimited records. There was no complete request with a wholly missing Nexus. The source gives the exact ordered format and a single record template. It does not explicitly illustrate multiple Continuity wrappers. The evidence shows provider output that violates the contract, and leaves the effect of more explicit multi-record wording untested. The reported failures are present in the provider-visible text before application parsing and rendering. They were observed with `stop`, `[DONE]` and no requested stop strings. Output truncation and transport interruptions were classified separately.

The **Repair Nexus** control can split fully populated Continuity records and remove one redundant wrapper when the boundaries are unambiguous and the resulting full OMP validates. It only changes framing inside the damaged tracker. The accepted narrative, original raw provider response, response slot, original generation link and original world balance are preserved. Repair publishes a new selectable response revision linked to the original, uses no inference, and does not enter the first-pass numerator. The action declines uncertain repairs. This study did not validate inferred reconstruction of absent tracker data. Ordinary Continue retains its existing authorization and behavior.

The Inspector now records exact visible-wire equivalence where safe, forwards a parsed `Retry-After` deadline, and identifies which local response size guard fired on new attempts. The existing ceilings, validation rules and terminal policy were retained. The earlier Sheer captures cannot be retroactively assigned a subtype.

## Semantic review

Completed initial scenes consistently used Mira, the wet landing and the third bell. They generally connected blue to the east landing or a running crossing. Meaning drift remained visible even among structurally valid responses. Trial 3 added a white-lamp rule and trial 19 relocated the emphasis to steering toward a wharf. Trial 2 supplied a color code and inferred luggage. Trials 10 and 14 supplied extra Rowan movement or physical action beyond the exact prompt. Most scenes left the decision to board open, but format validity cannot establish agency compliance. Internal cognition generally belonged to Mira. Several Continuity facts accurately restated the card and ferry timing while also adopting new story details as operational constraints. Relationship changes in trials 2 and 10 rely on thin interaction evidence. The app does not promote those fictional tracker claims into persistent world state. Optional Closing World State was assessed against the pinned adaptive contract and did not by itself determine narrative correctness.

## Application revalidation and recovery

| Operation | Outcome |
| --- | --- |
| Normal and Regenerate, trials 20–21 | Both accepted. Regenerate retained the original response as a swipe and the branch contained one user turn. Trial 20 had a recognized Nexus and an unrelated missing `obs_schedule` field. Trial 21 passed the full OMP contract. |
| Alternative, trial 22, then discard | The intact request received HTTP 200, `stop`, `[DONE]` and byte-identical visible output with the required Nexus absent. The provider returned an opening World State and visible narrative. The proposal reached `ready`. Discard cleared it and left the accepted head and history unchanged. |
| Swipe | Selecting the original changed the head with no change to the request counter. |
| Continue, trial 23 | Continued from a controlled edited prefix. The full accepted prefix remained byte-identical and the user message count remained one. The provider emitted an unexpected `obs_world` close and malformed Continuity. Transport and append invariants passed. OMP did not pass for the combined response. |
| Impersonate, trial 24 | Drafted in Rowan's voice without changing the accepted head. The draft introduced unestablished belongings and observations. |
| Second user turn, trial 25 | Accepted on the same branch with two user turns and a malformed Continuity wrapper. Local repair created a new response revision. |
| Default preset | The first application launch returned local `invalid-session` before any reservation. It exposed a prerequisite bug when every existing chat belonged to a named campaign. Saving a valid preset now initializes the Unfiled campaign when needed. The next launch proved that a new chat inherited the exact preset revision, order and Native strategy. |
| Inspector | The real application exported the visible response and settings for trial 20. The exported visible response and request fingerprint matched its retained attempt. The export recorded HTTP 200, `stop`, token usage and the wire-visible digest. |

The malformed originals from all nine complete first-pass failures and application trial 25 were repaired locally. All ten repaired responses passed OMP validation. Checks confirmed immutable originals and swipes, preserved narrative, unchanged balance, and zero recovery inference. This gives 10/10 among applied deterministic repairs. Trial 23 also has a damaged opening, outside this repair's scope. The study did not retry a failed provider request. The offline suite covers retry of the same user turn without duplicate publication.

Trial 22 is the confirmed whole-Nexus omission. The application now offers **Complete Trackers** for an eligible accepted Native reply with otherwise valid framing. An explicit click consumes an already-authorized Continue request. The compiled request asks only for the missing Nexus and a closing record if required and absent. The application rejects extra narrative, unsupported markup, invalid structures and interrupted results. It validates the final reply before selection, keeps the original revision and the exact visible recovery response, and performs no world mutation. Trial 22 remains discarded. The new control was verified using a loopback fixture, including rejection of unsolicited narrative and cancellation without replacing the original. No additional live completion inference was performed.

## Attempt accounting

25 live inference requests, 25 reconciled reservations, one separate authenticated models request, zero retries and zero rate limits. All 25 returned HTTP 200. Twenty-two had complete transport. Nineteen were independent first-pass trials, with 7/19 fully valid and 7/16 among completed transports. The six application requests used the approved follow-up budget. No paid route was used. The service and owner indicate USD 0.00 eligibility, and the API response did not include billing telemetry. The isolated profile finished on Offline demo with the live grant revoked and no active lock. Existing owner data, the original preset and both Laboratories were left outside the trial data root.

All rows below had HTTP 200. Usage is provider-reported input/output/reasoning. Full requested and returned identifiers, role arrays, exact body hashes, timing, digest comparisons, original visible response, redacted diagnostics and rendered evidence are in [the machine-readable results](evidence/multi-model-live-validation/results.json).

| Trial | Cohort | Application outcome | Finish | Duration, ms | Usage | Nexus / OMP |
| ---: | --- | --- | --- | ---: | --- | --- |
| 1 | Screen FP8 | Accepted | stop | 10154 | 8007/2141/1032 | Recognized / valid |
| 2 | Screen FP8 | Accepted | stop | 7151 | 8007/1366/462 | Malformed / invalid |
| 3 | Screen FP8 | Accepted | stop | 10940 | 8007/2596/1482 | Recognized / valid |
| 4 | Screen GLM | Accepted | stop | 80443 | 7630/1503/973 | Recognized / valid |
| 5 | Screen GLM | Body timeout | — | 180086 | — | — |
| 6 | Screen GLM | Accepted | stop | 36999 | 7630/1102/623 | Recognized / valid |
| 7 | Screen Sheer | Local response limit | — | 61375 | — | Malformed / incomplete |
| 8 | Screen Sheer | Local response limit | — | 57620 | — | Recognized / incomplete |
| 9 | Screen Sheer | Accepted | stop | 28953 | 8007/1906/— | Malformed / invalid |
| 10 | A | Accepted | stop | 9767 | 8007/2302/1060 | Malformed / invalid |
| 11 | A | Accepted | stop | 8638 | 8007/2002/1134 | Malformed / invalid |
| 12 | A | Accepted | stop | 8740 | 8007/1960/776 | Malformed / invalid |
| 13 | A | Accepted | stop | 13128 | 8007/2392/1324 | Recognized / valid |
| 14 | A | Accepted | stop | 9645 | 8007/2347/1068 | Malformed / invalid |
| 15 | B | Accepted | stop | 9742 | 7795/2261/1206 | Malformed / invalid |
| 16 | B | Accepted | stop | 9963 | 7795/1773/763 | Malformed / invalid |
| 17 | B | Accepted | stop | 9578 | 7795/2231/1199 | Malformed / invalid |
| 18 | B | Accepted | stop | 9507 | 7795/2190/1050 | Recognized / valid |
| 19 | B | Accepted | stop | 14490 | 7795/1822/755 | Recognized / valid |
| 20 | App Normal | Accepted | stop | 10746 | 8007/2639/1545 | Recognized / invalid |
| 21 | App Regenerate | Accepted | stop | 11540 | 8007/2039/997 | Recognized / valid |
| 22 | App Alternative | Ready, discarded | stop | 6913 | 8007/1369/656 | Absent / incomplete |
| 23 | App Continue | Accepted | stop | 8123 | 7945/1505/625 | Malformed / invalid |
| 24 | App Impersonate | Draft | stop | 3830 | 1476/462/168 | Not applicable |
| 25 | App second turn | Accepted | stop | 6803 | 9023/1348/359 | Malformed / invalid |

## Verification and open limits

| Offline check | Result |
| --- | --- |
| `node node_modules/typescript/bin/tsc --noEmit` | Passed. |
| Standalone TypeScript check for the `.mts` runners | Passed. Exact arguments are in the log. |
| `node scripts/boundaries.mjs` | Passed. |
| `node node_modules/vite/bin/vite.js build apps/web` | Passed with a bundle-size warning. |
| `node node_modules/vitest/vitest.mjs run --no-color` | 240 passed in 34 files, zero failed or skipped. |
| `node node_modules/@playwright/test/cli.js test --reporter=list` | 22 passed, zero failed or skipped. Ran after Vitest in a loopback-only browser. |

The original 234 Vitest and 22 Playwright cases were preserved. The offline checks used the supplied reference and Windows Node 24.24.0. [Exact offline commands and output](evidence/multi-model-live-validation/offline-checks.txt) · [Visual evidence and reproduction](evidence/multi-model-live-validation/INDEX.md)

Comparative C, Compatibility mode, nonstreaming mode and a marker-only experiment were left outside the collected live sample. There was no live evidence that would justify a global projection change. The Complete Trackers control is available when the Native reply meets the repair criteria and Continue is authorized. Its effectiveness with a real provider remains unverified. Ambiguous tracker content, unrelated opening damage, provider timing variance, and the historical Sheer limit subtype remain unresolved. Phase 4 work was outside this validation.

## Local history

- `c107adbc0a44c6e7f494778215af9044158b629f` reconciled the route restriction and pinned request ordering.
- `07d69f10315e7f60912bf6f3e97014907ca06a34` contains the validated harness, application fixes, recovery actions and tests. The review archive's `LOCAL_COMMIT.txt` records the separate evidence commit.
