# Phase 3.9.1 evidence index

All captures are from the actual application at 1920×1080 or 390×844. All sessions and tracker values are synthetic. The key field is empty and masked. No capture contains a browser address bar, pairing link or provider-private reasoning.

| Evidence | Source |
| --- | --- |
| [Configured FreeInference](connection-configured.png) | Isolated connection record with encrypted credential present and live access disconnected. |
| [Discovered-model picker](discovery-inventory-replay.png) | The actual settings UI populated by replaying the five names from the authenticated response to its loopback model-picker endpoint. The capture made no provider request. All exact names are in the separate [authenticated inventory](discovery.json). |
| [GLM valid Nexus](glm-valid-nexus-desktop.png) · [Mobile](glm-valid-nexus-mobile.png) · [Completed Inspector](glm-live-inspector.png) | Live trial 39, original preset. |
| [DeepSeek missing Nexus](deepseek-missing-nexus-desktop.png) · [During-run Inspector](deepseek-live-inspector.png) | Live trial 42 with the whole Nexus absent and trial 44 with the during-run transport evidence. |
| [Corrected Inspector](deepseek-plain-response-desktop.png) · [Mobile](deepseek-plain-response-mobile.png) | Saved trial 44 re-opened locally after restart using the corrected UI. The visible structural assessment is available from the saved text; transport is out of the restarted Inspector's retention window. |
| [Experimental T13](glm-experimental-t13.png) | Live trial 45 on the separately pinned draft. |
| [Whole Nexus before](whole-nexus-before.png) · [After](whole-nexus-after.png) | Actual **Complete Trackers** trial 48. |
| [Continuity before](continuity-before.png) · [After on mobile](continuity-after-mobile.png) | Actual trial 49, with the surviving original categories and new Continuity. |
| [Multi-record recovery](multi-record-after.png) · [Attempt Inspector](multi-record-inspector.png) | Actual trial 50. The reply has a restored Nexus and the isolated request allowance is exhausted. The exact four records are in the attempt JSON. |
| [Deterministic wrapper repair](loopback-local-wrapper-repair.png) | Actual app with its offline response fixture. No FreeInference patch needed the wrapper repair. |

To reproduce the corrected plain-response and wrapper-repair captures offline, build `apps/web`, set `TAVERN_CHROMIUM` to the installed Chromium or Chrome executable, and run `node node_modules/@playwright/test/cli.js test test/browser/generation-reliability.spec.ts --reporter=list` with pinned Windows Node. Evidence `15-auto-desktop.png` and `21-unverified-plain-response.png` are written beneath `test-results/generation-reliability/`. To revisit the stored live assessments in the isolated local data root, open the corresponding numbered Copper Reach chat, open Prompt Inspector Pro, select **History** and inspect the matching attempt. No inference is needed to inspect the saved revision. Repeating live validation would consume a new authorization and reservation.

[Machine-readable experiment evidence](experiments.json) · [Exact experimental change](T13_EXPERIMENT_DIFF.md) · [Offline verification log](offline-checks.txt) · [Final report](../../PHASE_3_9_1_FINAL_TUNING_REPORT.md)
