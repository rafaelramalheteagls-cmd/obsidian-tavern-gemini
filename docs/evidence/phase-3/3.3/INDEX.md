# Phase 3.3 compilation review evidence

[Exact test commands and results](TEST_RESULTS.md) · [Deterministic compilation and trace fixtures](COMPILATION_FIXTURES.json)

The captures come from the running app in Chrome on numeric loopback. Sessions and message text are synthetic. The supplied preset is represented by its fixture revision and structural diagnostics. Pairing information and the source JSON are excluded. The mobile capture uses viewport emulation.

| Capture | State | Viewport | Reproduction in `compilation.spec.ts` |
| --- | --- | --- | --- |
| [01-complete-compilation.png](01-complete-compilation.png) | Complete macro-free Native compilation | 1920 × 1080 | Bind the literal fixture, enter the synthetic lantern question and inspect before sending. |
| [02-blocked-compilation.png](02-blocked-compilation.png) | Blocked Compatibility compilation of the supplied reference | 1920 × 1080 | Open the synthetic reference session and inspect a new draft. |
| [03-blocked-mobile-pt-br.png](03-blocked-mobile-pt-br.png) | Blocked compilation in Brazilian Portuguese | 390 × 844 | Switch to Português (BR), narrow the viewport and reopen the Inspector. |

Build the app and use the Chrome and source-reference settings in the test results. Run `.\tavern.cmd run browser compilation.spec.ts` to reproduce the standalone captures under `test-results/phase-3.3/`. The bundled examples exclude archived databases and runtime identifiers. The reference traces contain module IDs, roles, placements, suppression decisions and diagnostic codes. Messages are included only for repository-owned synthetic examples.
