# Phase 3.6 offline verification

Verified on 10 December 2026 against implementation `d0e81ff`. Windows x64, pinned Node 24.24.0, Vitest 5.1.2, Vite 8.4.2 and one Chrome worker. Vitest exited before Playwright began. The runs used mock providers and allowed only numeric loopback for the guarded network fixtures.

## Exact commands

```powershell
$n = Resolve-Path .tools/node_modules/node-win-x64/bin/node.exe
$env:TAVERN_ENGINE_REFERENCE = (Resolve-Path references/Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json).Path
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
& $n node_modules/typescript/bin/tsc --noEmit
& $n scripts/boundaries.mjs
& $n node_modules/vite/bin/vite.js build apps/web
& $n node_modules/vitest/vitest.mjs run
& $n node_modules/@playwright/test/cli.js test
& $n --import tsx --import ./test/child-guard.ts scripts/audit-budgets.mts $env:TAVERN_ENGINE_REFERENCE
git diff --check a72c024 HEAD
```

| Check | Result |
| --- | --- |
| TypeScript and package boundaries | Exit 0 |
| Production build | Exit 0, 138 modules, 254 ms. Main JavaScript chunk 499.99 kB, 149.52 kB gzip, no chunk warning. |
| Vitest | Exit 0, 28 files, 207 passed, 0 failed, 0 skipped, 7.89 s |
| Playwright | Exit 0, 17 passed, 0 failed, 0 skipped, 1.4 minutes as printed by the runner |
| Original cases | All 196 Vitest and 16 Playwright cases retained |
| Reference matrix | 2,700 rows and 8 projection probes. Byte-identical repeat, SHA-256 `a5b6bc988c3847c8e7fe44a7a0f107ba37356ad14bf92b1dadd8c14803d2a9cb`. |
| Visual evidence | 12 byte-matched captures, 8 desktop and 4 mobile |
| Phase 3.6 browser case | One in-process mock generation. No discovery. |
| External inference, discovery and tokenizer downloads | 0 |

Eleven new Vitest cases exercise role policies, exact reserves and limits, adaptive optionality, deterministic history selection, revision immutability, precedence, parameter omission, tokenizer fallback, projected request equality, usage, prefill and generation lineage. The new browser case covers the profile library and editor, session pinning, overflow, approved replacement context, unsupported system placement, reported usage and PT-BR. The previous suites keep their OMP, unbound, authorization and persistence cases.

An earlier serial browser run detected a name collision between the legacy Temperature control and the inactive session override. The app now reveals session overrides when a model revision is selected. A later run found missing synthetic identities in the added optional-module test. The final complete serial run passed. No raw logs or pairing data are packaged. [Application evidence](INDEX.md)
