# Generation reliability evidence

These captures come from the running Windows application with a synthetic cast, temporary SQLite data and a deterministic mock. The browser was restricted to the Tavern origin and the fixture dispatched three loopback calls. **Connected** represents the synthetic mock in these screenshots.

| Screenshot | Size | Reproduce with the browser fixture |
| --- | --- | --- |
| [Complete Nexus](01-complete-nexus.png) | 1920 × 1080 | Send the first synthetic turn and expand its Nexus. |
| [Missing Nexus warning](02-missing-nexus.png) | 1920 × 1080 | Complete a second reply with an opening World State and no footer, then expand the warning. |
| [Collapsed structural diagnostics](03-collapsed-structure.png) | 1920 × 1080 | Close the diagnostics and observe the compact warning. |
| [Raw Response from message actions](04-raw-response.png) | 1920 × 1080 | Open **Raw Response** on the second assistant message. |
| [Detailed provider error](05-provider-details.png) | 1920 × 1080 | Regenerate once against HTTP 422 and expand **Provider error details**. |
| [Failed generation inspection](06-failed-attempt.png) | 1920 × 1080 | Select **Inspect failed attempt** and check Regenerate and its historical transport evidence. |
| [Safe diagnostic export](07-safe-export.png) | 1920 × 1080 | Select **Export**, then **Prepare redacted export**. |
| [Mobile chat](08-mobile.png) | 390 × 844 | Return to the selected reply and collapse provider details at the mobile viewport. |

Run the targeted Playwright command in [test results](TEST_RESULTS.md) to recreate the eight PNGs under `test-results/generation-reliability/`. Session and provider IDs visible in the screenshots belong to the temporary synthetic workspace.

## Reproduce the comparison

1. Verify SillyTavern release 1.19.1 and SHA `82b64a45c34facbc98ff4b9f33c067d3ccab6a17` in the existing public-reference checkout. Verify the copied source matches the pinned checkout. Copy its source, defaults and existing installed runtime dependencies into `.data/prompt-parity-capture/engine`. Leave upstream application data and secrets outside the copy. The scripts use only a disposable capture profile below `.data/prompt-parity-capture/`.
2. Supply the unchanged local preset and the installed Chromium binary. Its file hash is checked before compilation. The capture script launches the copied server with a numeric-IPv4-loopback-only socket and DNS guard, confines the browser to that origin, and checks the exact custom mock URL before allowing generation. It sets the original preset settings in the upstream runtime and invokes actual upstream generation on both scopes.
3. Convert the resulting private capture to the shareable fixture. The sanitizer preserves field values for synthetic data only. Imported prompt text is represented by lengths, structural markers and SHA-256 digests. The private capture and copied engine stay in the ignored data root.

```powershell
$node = '.\.tools\node_modules\node-win-x64\bin\node.exe'
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$reference = 'references/Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json'
& $node --import tsx scripts/capture-sillytavern-parity.mjs '.data/prompt-parity-capture/engine' $reference
$fixture = & $node --import tsx scripts/audit-generation-parity.mts $reference '.data/prompt-parity-capture/upstream-private.json'
[IO.File]::WriteAllText((Join-Path $PWD 'docs/evidence/generation-reliability/PARITY_FIXTURES.json'), ($fixture -join "`n") + "`n")
```

[Sanitized fixture](PARITY_FIXTURES.json) · [SHA-256 manifest](SHA256SUMS.txt) · [Prompt comparison](../../SILLYTAVERN_PROMPT_PARITY_REPORT.md) · [Hotfix report](../../PHASE_3_GENERATION_RELIABILITY_HOTFIX.md)
