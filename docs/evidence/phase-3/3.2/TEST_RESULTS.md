# Phase 3.2 offline verification

Verified on Windows x64 on 10 December 2026 against implementation `4cbf601`. The cases use isolated data roots and numeric loopback. The final browser regression exercised the supplied reference with a synthetic campaign and session. A separate browser run exercised the same workflow with the repository-owned synthetic reference.

## Commands

```powershell
.\tavern.cmd check
.\tavern.cmd run build
.\tavern.cmd test
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:TAVERN_ENGINE_REFERENCE = (Resolve-Path 'references/Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json').Path
.\tavern.cmd run browser
& .\.tools\node_modules\node-win-x64\bin\node.exe --import tsx --import ./test/child-guard.ts scripts/audit-obsidian-preset.mts references/Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json
git diff --check
```

Keep the reference-run screenshots before running the synthetic variant, which uses the same output paths.

```powershell
Remove-Item Env:TAVERN_ENGINE_REFERENCE
.\tavern.cmd run browser engine.spec.ts
```

## Results

| Check | Final result |
| --- | --- |
| TypeScript and package boundaries | Exit 0 |
| Vite production build | Exit 0, 126 modules, 231 ms |
| Vitest | Exit 0, 21 passed files, 138 passed, 0 failed, 0 skipped, 5.94 s |
| Playwright with the supplied reference | Exit 0, 13 passed, 0 failed, 0 skipped, 38.0 s, one Chrome worker |
| Focused synthetic browser case | Exit 0, 1 passed in 4.3 s |
| Source audit | Exit 0, verified the original SHA-256, definitions, scopes and selected mode contracts |
| Git whitespace check | Exit 0 |
| Native screenshots | 12 SHA-256 matches to the browser originals, 11 at 1920 × 1080 and one at 390 × 844 |
| External inference requests | 0 |

The three added server cases cover staging, owner and expiry checks, metadata and order preservation, Native and Compatibility activation, revision immutability, invalid dependencies, stale writes, archive and restore, and explicit campaign/session bindings. The new browser case checks CSRF refusal, an import preview before a durable save, draft synchronization, keyboard reordering, plain-text markup isolation, unsaved-change protection, cycle rejection, history, session pinning and the Brazilian Portuguese mobile workspace. All earlier offline tests were retained. No live or native mobile-device validation was attempted.

[Capture index](INDEX.md) · [Phase 3 progress](../../../PHASE_3_PROGRESS.md)
