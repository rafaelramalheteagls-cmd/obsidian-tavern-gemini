# Phase 3.4 review evidence

Actual Chrome captures from the running application on numeric loopback. The captured sessions, prompt templates and content are original synthetic fixtures. No simulated images, credentials, pairing links or actual reference prompt text appear in the images. Mobile uses browser viewport emulation.

| Capture | State | Viewport | Reproduction in `protocols.spec.ts` |
| --- | --- | --- | --- |
| [01-expanded-normal.png](01-expanded-normal.png) | Normal compilation with macro-only declarations and the expansion ledger | 1920 × 1080 | Open the ferry session, inspect Normal and expand Macro evaluation. |
| [02-continue.png](02-continue.png) | Continue with S01, X02 and the external nudge | 1920 × 1080 | Select Continue in the bound Inspector and compile the preview. |
| [03-player-draft.png](03-player-draft.png) | Impersonate with X01 and the expanded player prompt | 1920 × 1080 | Select Impersonate and compile again. |
| [04-macro-diagnostics.png](04-macro-diagnostics.png) | Nested syntax refusal | 1920 × 1080 | Open the nested test preset session and inspect Normal. |
| [05-expanded-budget.png](05-expanded-budget.png) | Input overflow after expansion | 1920 × 1080 | Open the amplification fixture and inspect its 8,192-token configuration. |
| [06-mobile-pt-br.png](06-mobile-pt-br.png) | Blocked Inspector in Brazilian Portuguese | 390 × 844 | Switch to Português (BR), narrow the viewport and inspect the amplification fixture. |

Build as shown in the [test results](TEST_RESULTS.md) and run `.\tavern.cmd run browser protocols.spec.ts` to reproduce these captures under `test-results/phase-3.4/`. [Protocol fixtures and sanitized reference traces](PROTOCOL_FIXTURES.json)
