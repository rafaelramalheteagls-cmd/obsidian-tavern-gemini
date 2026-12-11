# Offline test results · Phase 1.3 corrections

Windows x64 · 10 December 2026 · local synthetic data.

| Check | Result |
| --- | --- |
| `.\tavern.cmd check` | TypeScript and package boundaries passed |
| `.\tavern.cmd run build` | Vite production build passed, 116 modules |
| `.\tavern.cmd test` | 106 passed across 15 files in 4.60 s |
| `.\tavern.cmd run browser` | 6 passed in 19.8 s |
| Native screenshots | One 1920 × 1080 desktop and three 390 × 844 mobile captures |

The browser suite used installed Chrome, one worker and numeric loopback. The service tests mock DNS and HTTPS. The browser regression verifies the inline continuation, original text after Stop and reload, no requests on swipe selection, authorization counters, revocation and fresh consent. The service test checks diagnostic classification and the absence of prompt, response and reasoning text. No external providers were contacted.

To reproduce, run the build first, then in PowerShell run

```powershell
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
.\tavern.cmd run browser
```

The affected screenshots appear in `test-results/corrections/`. Their capture steps are in the [corrections report](../../PHASE_1_3_CORRECTIONS.md).
