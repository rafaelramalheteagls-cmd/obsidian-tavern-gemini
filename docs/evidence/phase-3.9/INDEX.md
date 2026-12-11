# Phase 3.9 evidence index

The files below are captures from the running applications. The visible content belongs to the synthetic Copper Reach and Copper Ferry fixtures. Local pairing information, credentials and private reasoning are excluded.

| Evidence | Source and state |
| --- | --- |
| [Whole-footer recovery](live-whole-tracker-request.png) | Desktop live Tavern with the missing Nexus and the explicit completion control. |
| [Recovered reply on desktop](live-recovered-nexus-desktop.png) · [Mobile](live-recovered-nexus-mobile.png) | Live Tavern after trial 28, with the source narrative and the validated revision. |
| [Recovery attempt Inspector](live-recovery-inspector.png) | Live Tavern Inspector showing the exact trial 28 HTTP and terminal evidence. |
| [Native attempt Inspector](live-native-inspector.png) · [Compatibility attempt Inspector](live-compatibility-inspector.png) | Live Tavern historical records for trials 31 and 33. |
| [Pinned SillyTavern display](live-upstream-desktop.png) | Upstream desktop showing the synthetic visible narrative and tracker text returned for trial 36 through the protected relay. |
| [Single missing category](loopback-single-category-desktop.png) · [Completed on mobile](loopback-single-category-mobile.png) | Offline Tavern before and after the controlled patch. The completion control disappears after validation. |
| [Specific local response limit](loopback-response-limit.png) | Offline Tavern Inspector reporting `SSE frame size` and a retained visible partial. |

To reproduce the offline captures, build `apps/web` with Vite, set `TAVERN_CHROMIUM` to the installed Chromium or Chrome executable, and use the repository's pinned Windows Node to run `node node_modules/@playwright/test/cli.js test test/browser/generation-reliability.spec.ts --reporter=list`. The case uses a temporary database, an original synthetic preset and a local SSE endpoint. It writes the actual 1920×1080 and 390×844 browser images beneath `test-results/generation-reliability/` as captures `18`, `19` and `20`. No remote request is needed.

The [machine-readable results](experiments.json) contain the exact synthetic visible responses, effective settings, sanitized transport and token accounting, and a separate offline replay of the rejected patch. The [semantic rubric](semantic-rubric.json) contains human-labeled control pairs. The [offline verification log](offline-checks.txt) contains exact commands and results. See the [report](../../PHASE_3_9_RELIABILITY_POLISH_REPORT.md) for definitions and trial interpretation.
