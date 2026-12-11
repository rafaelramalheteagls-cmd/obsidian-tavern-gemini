# Phase 2.5 character card evidence

Actual Chrome screenshots from a paired Tavern instance with a temporary data root, original synthetic card fixtures and the offline gateway. The mobile capture uses viewport emulation.

| Capture | Viewport | Reproduction |
| --- | --- | --- |
| [01-import-preview.png](01-import-preview.png) | 1920 × 1080 | Open Characters, choose Import card, then select the V3 PNG fixture containing Célia da Névoa. Review the normalized portrait, greetings and lorebook count. |
| [02-import-warnings.png](02-import-warnings.png) | 1920 × 1080 | Select a PNG whose preferred V3 payload is invalid and whose V2 payload validates. Review the warning and the explicit V2 recovery control. |
| [03-import-success.png](03-import-success.png) | 1920 × 1080 | Confirm the valid V3 preview and check the first saved revision. |
| [04-duplicate-handling.png](04-duplicate-handling.png) | 1920 × 1080 | Select the same file again. Check both duplicate choices and the disabled confirmation button before choosing. |
| [05-export-review.png](05-export-review.png) | 1920 × 1080 | Open Export for the imported card, choose Character Card V2 PNG and review which V3 fields will be omitted. |
| [06-import-mobile.png](06-import-mobile.png) | 390 × 844 | Reopen the duplicate import preview at mobile width. Scroll to review warnings and choices below the fold. |

Build the web app with `.\tavern.cmd run build` and run `.\tavern.cmd run browser card-transfer.spec.ts` with the configured Chrome browser. The test restricts browser traffic to its local application and writes the captures to `test-results/phase-2.5/`.
