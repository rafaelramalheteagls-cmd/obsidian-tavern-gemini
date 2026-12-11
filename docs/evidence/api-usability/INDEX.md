# API Connections hotfix evidence

Unedited captures from the compiled Tavern application in Chrome. Desktop is 1920 × 1080 and mobile is 390 × 844. The browser used an isolated data root, an original synthetic key and a loopback mock. The key is masked in the entry screenshot. Other shots show an empty input or a keyless connection. No personal configuration or pairing link appears.

| Capture | State |
| --- | --- |
| [01](01-no-credential.png) | Required authentication with no saved key |
| [02](02-masked-entry.png) | Masked synthetic API key before first save |
| [03](03-encrypted-credential.png) | Saved encrypted record and cleared input |
| [04](04-replacement.png) | Replacement feedback and cleared input |
| [05](05-model-discovery.png) | Two model IDs returned by the loopback mock |
| [06](06-connection-test.png) | Successful status for the loopback models endpoint |
| [07](07-mobile-connection.png) | Connection and credential fields on a narrow viewport |
| [08](08-mobile-pt-br.png) | Brazilian Portuguese mobile connection fields |

## Reproduce

Build the production web assets using the pinned Windows tooling, then run the credential application test with local Chrome:

```powershell
$pinnedNode = '.\.tools\node_modules\node-win-x64\bin\node.exe'
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
& $pinnedNode .\node_modules\vite\bin\vite.js build apps/web
& $pinnedNode .\node_modules\@playwright\test\cli.js test credentials.spec.ts
```

The test writes to `test-results/api-usability`, verifies successful credential mutations with the real DPAPI vault and restarts the local host with the same isolated data root. It refuses foreign browser origins. The mock records only the method and path. Its two requests are `GET /v1/models`.

[Verification](TEST_RESULTS.md) · [Checksums](SHA256SUMS.txt)
