# Phase 3.5 offline test results

Verified on 10 December 2026 using Windows x64, Node 24.24.0, Vitest 5.1.2, Vite 8.4.2 and installed Chrome. The implementation commit is `f9999b9`. The tests use synthetic data and mock inference. Vitest exited before Playwright began.

## Commands

```powershell
$n = Resolve-Path .tools/node_modules/node-win-x64/bin/node.exe
$env:TAVERN_ENGINE_REFERENCE = (Resolve-Path references/Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json).Path
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
& $n node_modules/typescript/bin/tsc --noEmit
& $n scripts/boundaries.mjs
& $n node_modules/vite/bin/vite.js build apps/web
& $n node_modules/vitest/vitest.mjs run
& $n node_modules/@playwright/test/cli.js test
git diff --check 07c6e18 HEAD
```

The pinned Node entry points used the existing installed dependencies. The package wrapper's auto-install selected the host Node 24.22.3 and rejected the engine mismatch. The offline install check also lacked metadata for an optional non-Windows package. The verified run used a local OMP workspace link with the already installed packages. Chrome needed permission to access the numeric loopback server outside the shell sandbox. The verified browser suite denied non-loopback traffic through the repo guard and routed the OMP case exclusively to its own local origin.

| Check | Result |
| --- | --- |
| TypeScript | Exit 0 |
| Package boundaries | Exit 0 |
| Production build | Exit 0, 134 modules, 402 ms, no chunk warning |
| Vitest | Exit 0, 26 files, 196 passed, 0 failed, 0 skipped, 7.53 s |
| Playwright | Exit 0, 16 passed, 0 failed, 0 skipped, 51.8 s |
| Reference verification | 35 tag forms from 33 schemas, two scopes and two strategies |
| OMP browser inference | Three in-process mock calls, including one cancelled stream |
| Source SHA-256 | `4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3` |
| External provider requests | 0 |

The new core file has 38 cases and the new server file has four. Coverage includes every tracker and interface, raw offsets, CRLF and split Unicode, legal and malformed wrappers, all resource limits, early World End and terminal diagnostics, exact reference provenance, inactive schemas, state isolation, draft isolation, stale and cancelled responses, Native Continue joins and Compatibility postfix behavior. One new browser case exercises every renderer and records 27 captures. It checks accessible controls, Stop, no dispatch on swipe selection, preference persistence, responsive layout, PT-BR strings, safe fictional markup and unbound narrative. The original 169 regression cases remain in the suites.

The initial targeted browser pass hit the sandbox's loopback restriction. The isolated rerun and then the complete serial run passed. No raw runner logs or short-lived pairing data are included. [Screenshot checksums and reproduction](INDEX.md)
