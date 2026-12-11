# Multi-model validation evidence

The evidence is limited to the isolated synthetic Copper Reach study. The screenshots show the real application. Desktop captures are 1920 × 1080 and mobile captures are 390 × 844. The local repairs use already captured live replies. Two separately labeled images use offline loopback fixtures.

| File | Source and view |
| --- | --- |
| `trial-1-chat.png`, `trial-1-mobile.png` | Live screening trial 1, narrative workspace. |
| `trial-1-inspector.png`, `trial-4-inspector.png` | Live FP8 and GLM screening attempts, exact retained Inspector evidence. |
| `trial-10-inspector.png`, `trial-15-inspector.png` | Live A and B first attempts, with separate and grouped Native projections. |
| `trial-20-inspector.png` | Live application Normal attempt, used to verify the visible-content export. |
| `repair-nexus-before.png`, `repair-nexus-after.png`, `repair-nexus-mobile.png` | Original trial 2 and the explicit local repair. The disconnected footer reflects the selected test profile at capture time. The attempt remains attributed to the original FP8 route. |
| `repair-9-before.png`, `repair-9-after.png` | Live Sheer trial 9 and its local repair. |
| `offline-complete-trackers-before.png`, `offline-complete-trackers-after.png` | Loopback fixture. Explicit completion of an otherwise intact reply with the required Nexus absent. |

`results.json` contains the per-attempt evidence, model cohorts and operation checks. `discovery.json` contains the sanitized model inventory from the one protected list request. `app-export-20.json` retains the safe Inspector export and the synthetic visible reply. `upstream-loopback.json` is the pinned SillyTavern fixture capture with message fingerprints and simulated outcomes. `offline-checks.txt` contains the commands and actual outcomes. The [validation report](../../PHASE_3_MULTI_MODEL_LIVE_VALIDATION_REPORT.md) records how to interpret these sources.

The rendering evidence was captured from the trial branch under the normal application server. The browser runner restricts requests to that loopback application. Reproduce the evidence from the recorded sessions by opening each numbered Copper Reach chat and its **Inspect prompt** history. For new authorized trials, see the [live methodology](../../LIVE_TEST_METHODOLOGY.md). The offline completion screenshots come from `test/browser/generation-reliability.spec.ts` and require no external service. Historical visible attempt export is available during the running host session. The review files retain only explicitly selected synthetic text and redacted metadata.
