# Phase 2.1 workspace screenshots

Actual Chromium captures using the synthetic ferry story. Desktop uses 1920 × 1080. Mobile uses 390 × 844 emulation. The visible provider in the last capture is a loopback mock.

| Capture | Reproduce in the browser suite |
| --- | --- |
| [01-chronicle-desktop.png](01-chronicle-desktop.png) | Send a local demo turn, resize both panels and reload. |
| [02-home-desktop.png](02-home-desktop.png) | Open Home with an accepted chronicle available. |
| [03-settings-desktop.png](03-settings-desktop.png) | Open Settings, jump to Appearance and select Wide narrative width. |
| [04-focus-desktop.png](04-focus-desktop.png) | Return to Chronicles and enable Focus mode. |
| [05-navigation-mobile.png](05-navigation-mobile.png) | Resize the viewport and open the left drawer. |
| [06-session-details-mobile.png](06-session-details-mobile.png) | Close navigation and open Session details. |
| [07-authorization-compact-mobile.png](07-authorization-compact-mobile.png) | Collapse the live authorization disclosure in the mocked owner session. |

The first six captures come from `test/browser/client.spec.ts` and the last comes from `test/browser/phase13.spec.ts`. Build with `.\tavern.cmd run build` and run `.\tavern.cmd run browser` using installed Chrome or the configured Playwright browser. The raw screenshots are written to `test-results/phase-2.1/`. They contain no pairing fragment, credential or personal data.
