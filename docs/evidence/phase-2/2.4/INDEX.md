# Phase 2.4 campaign and session evidence

Native Chromium captures from the running Tavern interface. The fixture uses an invented harbor campaign, local synthetic artwork, and the offline demo gateway. No provider calls were made. Mobile viewport emulation is used.

| Capture | State | Viewport | Reproduction |
| --- | --- | --- | --- |
| [01-campaign-creation.png](01-campaign-creation.png) | Campaign creation | 1920 × 1080 | Fill title and description, upload the synthetic cover and select defaults before saving. |
| [02-campaign-overview.png](02-campaign-overview.png) | Campaign overview | 1920 × 1080 | Open the saved campaign before creating sessions. |
| [03-session-navigation.png](03-session-navigation.png) | Session navigation | 1920 × 1080 | Create one alternate-greeting session and one empty session in the same campaign. |
| [04-active-chat.png](04-active-chat.png) | Active chat | 1920 × 1080 | Resume the first session and complete a local demo turn. The side panel shows the configuration that produced the reply. |
| [05-revision-selection.png](05-revision-selection.png) | Revision selection | 1920 × 1080 | Edit the first session and choose the newer character and another persona. The history panel shows the current baseline. |
| [06-campaign-mobile.png](06-campaign-mobile.png) | Mobile campaign | 390 × 844 | Restore the archived campaign and inspect its sessions and branch links in the narrow viewport. |
| [07-session-mobile.png](07-session-mobile.png) | Mobile session | 390 × 844 | Resume the updated session. The historical turn retains its original speaker, and the composer uses the current persona. |

Build the UI and run `.\tavern.cmd run browser chronicles.spec.ts` with the configured Chromium browser. The test uses a temporary data root and writes PNGs to `test-results/phase-2.4/`. Mobile sections scroll and the context drawer is closed in the mobile chat capture.
