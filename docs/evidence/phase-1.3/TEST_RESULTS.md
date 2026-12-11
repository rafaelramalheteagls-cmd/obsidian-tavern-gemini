# Offline verification · 10 December 2026

Windows x64, workspace Node 24.24.0, Vitest 5.1.2, Vite 8.4.2 and Playwright 1.65.2 with installed Chrome. These are sanitized results from the final full runs.

| Check | Outcome |
| --- | --- |
| `.\tavern.cmd check` | TypeScript and package boundaries passed |
| `.\tavern.cmd run build` | Passed, 116 modules transformed |
| `.\tavern.cmd test` | 105 passed across 15 files in 4.48 s, zero failed or skipped |
| `.\tavern.cmd run browser` | 6 passed with one worker in 18.1 s, zero failed or skipped |
| `.\tavern.cmd run benchmark` | Four synthetic sizes, three samples each, assertions passed. See [raw measurements](benchmark.json) |
| `.\tavern.cmd start prepare-practice` | Created an independent synthetic database and unselected profile. Demo selected. No credential or owner authorization |

For browser reproduction, build first, then in PowerShell use

```powershell
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
.\tavern.cmd run browser
```

## Browser cases

| Case | Seconds |
| --- | ---: |
| Desktop pairing, streaming, persistence, edit, branch and stop | 4.5 |
| Narrow layout, Portuguese, Unicode, keyboard and inert HTML | 2.0 |
| Connection persistence, session renewal, selection and gates | 1.1 |
| Synthetic BeaverNet preview hash and missing-credential block | 0.7 |
| Supervised loopback review, explicit send, reload and mobile stop | 4.1 |
| Reusable mock authorization, swipes, interrupted recovery, revocation and 23 captures | 4.2 |

## Coverage and limits

All 87 previous Vitest and five previous browser cases were retained. Additions cover 12 access cases, five mocked service cases, one practice case and one new browser workflow. The latter counts exactly seven local mock requests, including an interruption and a simulated 503. Prompt inspection, local sibling changes, reload and revocation produced no extra dispatch. An early capture failed because the progress and terminal notices briefly coexisted. The scenario now waits for Stop to disappear before asserting the terminal error. The final Portuguese capture checks the translated completion label.

The socket guard denies external destinations. Browser contexts use same-origin routing and block WebSockets. The production transport tests substitute DNS and HTTPS in-process. Actual loopback and Windows DPAPI tests required local execution outside the socket-restricted sandbox with the test guards retained. No external provider requests, discovery or probes. No packet capture or provider billing verification. Windows browser auto-open and desktop double-click were not exercised against the owner's browser. The real server entry point, termination, backup and restore were exercised in temporary storage.
