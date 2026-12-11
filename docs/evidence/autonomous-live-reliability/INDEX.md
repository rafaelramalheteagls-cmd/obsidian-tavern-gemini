# Autonomous reliability evidence

[Experiment results](EXPERIMENTS.json) contain 25 Tavern simulated HTTPS samples and five pinned SillyTavern loopback requests. The JSON includes message-role sequences, exact body and sanitized content digests, request settings, simulated provider evidence, extraction and structural outcomes. Imported prose is represented by fingerprints. Only original synthetic response text is included.

## Application screenshots

The compiled application used a temporary synthetic workspace and a deterministic loopback mock. Seven screenshots are included. All connection badges shown refer to the local mock.

| Capture | Viewport | Reproduce in the browser fixture |
| --- | --- | --- |
| [Valid Nexus](01-complete-nexus.png) | 1920 × 1080 | Accept the complete synthetic reply and expand its tracker snapshot. |
| [Missing Nexus](02-missing-nexus.png) | 1920 × 1080 | Accept a reply with opening World State and prose, then expand structural diagnostics. |
| [Actual completed attempt](09-completed-attempt.png) | 1920 × 1080 | Open **Inspect prompt** after the first reply with the composer empty. |
| [Actual failed attempt](06-failed-attempt.png) | 1920 × 1080 | Regenerate into a deterministic HTTP 422 response, then select **Inspect failed attempt**. |
| [Visible response export](10-exported-response.png) | 1920 × 1080 | Explicitly opt in to visible content and inspect the completed attempt's exported reply. The browser also checks the attached HTTP status, model, usage, fingerprints and dispatched parameters from that same export. |
| [Default session configuration](11-default-session.png) | 1920 × 1080 | Pin the current session with **Use for new chats**, then open **New chat**. |
| [Mobile chat](08-mobile.png) | 390 × 844 | Collapse the provider details at the mobile viewport. |

## Reproduction

The [test record](TEST_RESULTS.md) lists the exact commands. Run `test/browser/generation-reliability.spec.ts` to recreate the PNGs under `test-results/generation-reliability/`. The upstream capture needs a disposable copy of the pinned reference and its existing runtime dependencies below `.data/prompt-parity-capture/engine`. Use the original local preset. Preserve the numeric loopback process guard and browser routing restrictions.

```powershell
$node = '.\.tools\node_modules\node-win-x64\bin\node.exe'
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$ref = (Resolve-Path 'references/Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json').Path
$env:TAVERN_ENGINE_REFERENCE = $ref
$env:TAVERN_MATRIX_EVIDENCE = Join-Path $PWD '.data/tavern-matrix.json'
& $node .\node_modules\vitest\vitest.mjs run apps/server/reliability-matrix.test.ts
& $node --import tsx scripts/capture-sillytavern-parity.mjs '.data/prompt-parity-capture/engine' $ref --copper-reach
```

The first command writes the Tavern results to `TAVERN_MATRIX_EVIDENCE`. The second writes sanitized upstream evidence to `.data/prompt-parity-capture/copper-upstream-sanitized.json`. The [SHA-256 manifest](SHA256SUMS.txt) covers the archived package contents. [Investigation report](../../PHASE_3_AUTONOMOUS_LIVE_RELIABILITY_REPORT.md) · [Live methodology](../../LIVE_TEST_METHODOLOGY.md)
