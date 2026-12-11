# Live Access hotfix evidence

Unedited screenshots from the compiled app in Chrome, with device scale 1 and fictional local fixture data. The review uses 1920 × 1080 desktop and 390 × 844 mobile captures. The displayed endpoint belongs to the synthetic loopback service. Pairing fragments and credentials are excluded.

| Capture | State |
| --- | --- |
| [01](01-api-connections.png) | Saved connection in API Connections with the primary Connect action and collapsed optional controls |
| [02](02-connected.png) | Connected profile with its selected model |
| [03](03-chat-indicator.png) | Connected chat header with the ordinary composer and no cumulative budget strip |
| [04](04-disconnected.png) | Explicit disconnect after a connected session |
| [05](05-advanced-restrictions.png) | Expanded optional request and operation limits |
| [06](06-reauthorization.png) | A saved profile edit requires reconnecting |
| [07](07-mobile-connection.png) | Connect and optional restoration on mobile |
| [08](08-mobile-pt-br.png) | Connected mobile state in Brazilian Portuguese |

## Reproduce

Use Node 24.24.0 and local Chrome. Build the production web assets, then run the connection workflow in isolation:

```powershell
$pinnedNode = '.\.tools\node_modules\node-win-x64\bin\node.exe'
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
& $pinnedNode .\node_modules\vite\bin\vite.js build apps/web
& $pinnedNode .\node_modules\@playwright\test\cli.js test live-access.spec.ts
```

The test writes `test-results/live-access-usability`. It observes all provider operations at the isolated loopback mock and rejects foreign browser origins. It restarts the application against the same temporary DPAPI and SQLite root before changing its synthetic profile and disconnecting.

[Exact test results](TEST_RESULTS.md) · [Checksums](SHA256SUMS.txt)
