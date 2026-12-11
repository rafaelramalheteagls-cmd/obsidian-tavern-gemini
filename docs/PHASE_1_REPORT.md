# Phase 1 report · Offline Foundation

**2026-12-10 · Windows x64 · complete for the approved offline scope.** All eight gates passed against implementation commit `11df720`. The final clean-source run passed 47 Vitest cases and two Playwright cases with zero failed or skipped tests. Phase 1.1 is awaiting separate authorization.

## 1. Implementation summary

The independent workspace contains a headless service, local Fastify host, React client, domain and DTO packages, Chat, Character, Lore, Memory, World and Prompt engines, a gateway and two repository implementations. A single-user story can be created, edited, forked, rolled back, continued and reopened. Generated alternatives and private drafts are separated from canonical history.

The web demo is intentionally scripted. It uses a synthetic river crossing, English fixture responses and independently selectable English and Brazilian Portuguese interface catalogs. No real model, key, endpoint, existing preset or private story was used. No personal SillyTavern installation or other Obsidian workspace was modified.

## 2. Architecture and rationale

The [approved package boundaries](ARCHITECTURE.md) remain in place. Application orchestration lives in `apps/server`. The headless Narrative service accepts injected time and persistence. The separate generation driver receives a provider port. The browser receives explicit view models through a restricted HTTP boundary. React state is local to the view. Zustand was optional in the approved stack evaluation and was unnecessary for this small screen. Tailwind supplies base and utility styling alongside original CSS and a local SVG. Desktop and compatibility packages await their approved phases.

- SQLite stores separate tables for stories, revisions, snapshots, branches, attempts, candidates, receipts, jobs and memories. Typed JSON payloads retain equivalent in-memory representations. Generated foreign keys, unique attempts, immutable-record checks, a single writer, transaction-wide state validation and conditional updates protect publication. The host holds an exclusive SQLite lock. The slice uses the default rollback journal with full synchronization. WAL is unnecessary for the initial workload.
- Narrative parents define the active path. Derivation links preserve edit and continuation provenance. Every selected head change increments its epoch and creates a durable job intent. Acceptance validates the captured guard and recomputes the turn's effects from its original base. The example reducer recognizes explicit synthetic spend markers. Memory checks every source against the path and audience, including a second check when a delayed job publishes.
- Interrupted and length-limited safe text can be retained in private candidates through the headless retention option. Discard, edit, validated partial acceptance and guarded continuation are explicit operations. Retention is off in the browser demo. Cancelled material is ineligible for promotion.
- Native planning resolves character, persona, selected history, audience-filtered memory, one bounded lore example and typed modules. It preserves literal interpolated data, orders depth injections, counts the final projection and returns a trace and SHA-256 digest. Reasoning policies are typed. Only Disabled is enabled. Exposed reasoning fields emit a content-free signal and are discarded. There is no access to hidden reasoning.
- The server uses an in-process fake by default. Only tests instantiate the separate adapter for the approved numerical loopback mock. An exact address, port, path and synthetic key format are required. A single gateway instance rejects concurrent excess work as busy. There is no automatic generation retry.

## 3. Dependency versions

| Area | Pinned versions |
| --- | --- |
| Runtime and store | Windows Node 24.24.0 LTS, pnpm 11.25.0, bundled SQLite 3.54.1 via node:sqlite |
| Compiler and import checks | TypeScript 7.0.2, tsx 4.23.15, oxc-parser 0.162.0 |
| Server and schemas | Fastify 5.12.8, @fastify/static 11.0.0, Zod 4.6.7 |
| Web | React and react-dom 19.3.1, Vite 8.4.2, Tailwind CSS and its Vite plugin 4.3.5 |
| Tests and typings | Vitest 5.1.2, @playwright/test 1.65.2, @types/node 24.19.4, @types/react 19.3.3, @types/react-dom 19.3.0 |

The [inventory](DEPENDENCIES.md) records 140 installed package versions including the two bootstrap tools. The frozen lock covers workspace dependencies. The two npm bootstrap packages are version-pinned separately. The installed Chrome used for the browser run had the 158.0.8127.108 application directory. Distribution licensing remains deferred. See [decisions](DECISIONS.md) for the runtime evaluation.

## 4. Acceptance gates

| Gate | Result | Evidence |
| --- | --- | --- |
| AC1 | Pass | T01, strict TypeScript, parser-based package checks, negative import tests and clean-source headless execution. No graphical environment or external services needed by Vitest. |
| AC2 | Pass | T02 and T11 on both backends. Purse 10 → 7 → 8 → 7 → 10, original branch recall, private and sibling exclusion, selection without inference, drafts, partial handling, edit, fork and rollback. |
| AC3 | Pass | T03 and T04 inject faults before snapshot, before commit and after commit. Receipt replay, stale epoch after returning to a prior head, cancellation, restart, backup and restore tests passed. |
| AC4 | Pass | T05 deterministic role and depth ordering, disabled and mode filters, character/persona projection, bounded lore, literal substitutions, exact fit and zero transport on required overflow. |
| AC5 | Pass | T06 fake and loopback paths, discovery and manual model fallback, normalized streaming and nonstreaming, cold and active cancellation, missing terminal events, error classes, shared cooldown, usage provenance and separate reasoning. |
| AC6 | Pass | T07 origin, Host, session, pairing replay, CSRF, redirect, endpoint override, canary, prior-input isolation and hostile HTML checks. See section 7 for scope. |
| AC7 | Pass | T08 real headless Chrome, keyboard, streamed preview, cancellation followed by reload, swipe persistence, edit, branch, inspector, PT-BR, RTL content and narrow layout. |
| AC8 | Pass | Setup, migration, recovery, test records, screenshots, source hashes and limitations are documented. No external publication. |

## 5. Commands, results and failures

The baseline was rerun from a fresh tracked-file export. It contained no installed dependencies, prior test data or untracked archive. The browser suite generated fresh screenshots. The temporary verification directory was removed after success.

```powershell
$root = Join-Path ([IO.Path]::GetTempPath()) ('obsidian-tavern-verify-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $root | Out-Null
$zip = Join-Path $root 'source.zip'
$source = Join-Path $root 'source'
git archive --format=zip --output=$zip 11df720
Expand-Archive -LiteralPath $zip -DestinationPath $source
Push-Location -LiteralPath $source
.\tavern.cmd bootstrap
.\tavern.cmd install --frozen-lockfile
.\tavern.cmd check
.\tavern.cmd run build
.\tavern.cmd test
$env:TAVERN_CHROMIUM = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
.\tavern.cmd run browser
.\tavern.cmd install --offline --frozen-lockfile
Pop-Location
```

| Check | Clean-source outcome |
| --- | --- |
| Bootstrap and frozen install | 2 local tools and 138 workspace packages installed. Lockfile stayed current. A transient npm registry socket error on a Rolldown binary recovered on package-manager retry. |
| Types and graph | `tsc --noEmit` and `node scripts/boundaries.mjs` passed. The guard checks internal declarations, import/export syntax, literal dynamic imports, type-only paths and selected ambient APIs. |
| Web build | Vite production build passed with 18 modules. JavaScript bundle 236.37 kB before gzip. |
| Vitest | 7 files, 47 passed, 0 failed, 0 skipped. Clean export duration 6.33 s. |
| Playwright | 2 passed, 0 failed, 0 skipped in 8.0 s. An informational NO_COLOR/FORCE_COLOR warning did not affect results. |
| Offline reinstall | Frozen lock accepted for 13 workspace projects. No registry access required with the store populated. |

Additional working-tree checks were `.\tavern.cmd run licenses`, `git diff --check`, `git diff d5fb5c9..HEAD --check`, `git status --short --branch` and `git remote -v`. The regenerated license inventory was unchanged. The suite files are [foundation](../test/foundation.test.ts), [repositories](../packages/database/repository.test.ts), [narrative](../apps/server/narrative.test.ts), [planner](../apps/server/planner.test.ts), [gateway](../apps/server/gateway.test.ts), [HTTP](../apps/server/http.test.ts), [launch](../test/launch.test.ts) and [browser](../test/browser/client.spec.ts).

### Problems found during implementation

- `npm.cmd view node@24 version --json --fetch-retries=0 --fetch-timeout=6000` hit sandbox DNS denial (ENOTFOUND). Authorized setup outside that restriction succeeded. The local binary is under `node-win-x64\bin`. An initial probe used the package root and was corrected.
- The first resolution refused @types/node 24.19.5 under the minimum release age. Pinning 24.19.4 retained the check. Adding workspace packages with `.\tavern.cmd install --offline` required uncached supply-chain metadata. A regular authorized install refreshed the graph. Frozen offline installation subsequently passed. The inventory script requires `run licenses` because pnpm reserves `licenses`.
- Initial network tests exposed a guard that also denied Node's lookup of literal loopback. It now permits only 127.0.0.1. The Windows sandbox independently denied connect with EACCES on 127.0.0.1:60438. Run `.\tavern.cmd test` in the restricted runner to reproduce the loopback dependency. Approved execution with normal loopback access retained the network guards. No firewall or antivirus change was made.
- The first working loopback run had 42 passes and one failure. Empty HTTP 200 streams were classified as interrupted. The decoder now distinguishes an empty stream from missing terminal evidence after content.
- The graph check rejected a domain property named window. It was renamed contextLimit. CSS needed an explicit type declaration. The graph checker now recognizes the official react-dom/client entry for the declared react-dom package, retaining internal deep-path rejection.
- The first browser run passed desktop and failed mobile because two close controls shared the same accessible name. The backdrop is now hidden from accessibility navigation. A manual backup check also revealed the CLI could create an empty source on a wrong path. It now refuses a missing database, covered by the launch test.

**Skipped and deferred.** No configured cases were skipped. T09, T10 and T12, live comparisons, desktop and device tests, production credential vaults, retention expiry, semantic/vector indexes, extensive randomized sequences and large-scale performance workloads were outside the Phase 1 evidence. Tests cover the applicable T01–T08 and T11 slice only.

## 6. Repository and migration verification

All 91 relative documentation links resolved. The application repository is independent on `main`. No Git remote is configured. The existing untracked `Obsidian-Tavern.rar` was excluded and left untouched. Application records use schema v1. A clean file migrates in a transaction. The repository checks foreign keys, consistent state and SQLite integrity, and refuses an unknown future version without changing it. Reopening preserved the accepted revision and pending intent. An interrupted attempt was marked without reissuing inference.

The launch regression starts the real Node entry point in a private test root, pairs, writes a synthetic conversation, terminates the process, backs up the closed store and restores to a fresh root. The recovered title is verified directly through SQLite. New destinations are required. No upgrade from a previous production schema exists. Follow [maintenance commands](OPERATIONS.md) for rehearsal before any future upgrade.

## 7. Security verification

The service binds 127.0.0.1 on an ephemeral port with a single-use fragment code, host-only HttpOnly SameSite cookie, expiry, origin and CSRF enforcement. The server holds the provider port. The browser cannot submit a credential, base URL or arbitrary upstream options. The test mock checked its authorization header using an ephemeral synthetic marker. Error echo, split content and reasoning tests checked that marker never appeared in normalized events, HTTP progress, prompt inspection, repository data, SQLite or backup. A static client bundle search for synthetic key prefixes, bearer headers, gateway implementation names and SQLite imports found none. The service uses no request-body or credential logging.

Vitest restricts application TCP connections, DNS and UDP in test workers. The launch test installs the guard in the child. Browser tests use fresh contexts, same-origin routing, blocked service workers and WebSockets, and disabled external name resolution. These are test-process controls, without an OS-wide containment or penetration-test claim. A host operator must keep the printed pairing link private.

## 8. Setup and launch

After setup and build in section 5, run `.\tavern.cmd start` and open the single-use local URL within ten minutes. The default data root is `.data`. No live model setup is required. See [Windows operations](OPERATIONS.md) for keyboard controls, browser selection, pairing, backup and recovery.

## 9. UI evidence

Playwright captured [desktop](evidence/desktop.png), [alternate responses](evidence/alternatives.png) and [Portuguese mobile layout](evidence/mobile-pt.png) using synthetic content. Reproduce with `.\tavern.cmd run build` and `.\tavern.cmd run browser`. New screenshots appear under ignored `test-results`. The narrow test uses a 390 × 844 viewport on desktop Chrome.

## 10. Known limitations

- The demo is a deterministic fixture. The greeting is introductory UI content. Generated fixture text stays English regardless of interface locale. No real-provider support or SillyTavern format parity has been measured.
- Partial editing, acceptance, continuation and discard are headless operations. The demo's default retention is off. No reasoning retention or display beyond the Disabled contract is implemented.
- The gateway normalizes up to two mock choices. The interactive driver requests one candidate per attempt. The native planner supports a small fixed preset and one keyed lore rule. Token figures are UTF-8-based estimates.
- The repositories validate a whole state view per write. This is suitable for bounded fixtures and small local histories. The outbox supports guarded publication through the headless service. No background summarizer, compactor or full world simulator runs.
- The private SQLite data root and backups are unencrypted. Desktop packaging, remote access, production credentials and application-wide localization of story content are excluded.

## 11. Unresolved risks

Before broader use, measure increasing graph size and memory pressure, review data-at-rest protection, exercise restore across future schema versions, and retest the bundled SQLite API on runtime upgrades. Confirm device trust and session revocation before LAN access. Real model capability limits, cost, rate-limit semantics, tokenizer accuracy and provider-required state remain unverified. The [decision log](DECISIONS.md) retains the open choices.

## 12. Commit history

| Commit | Scope |
| --- | --- |
| `d5fb5c9` | Phase 0 planning baseline |
| `986774d` | Independently committed review amendments |
| `1fc1e23` | Step 1, workspace and guards |
| `c7aa1d3` | Step 2, transactional storage |
| `c6331f9` | Step 3, narrative operations and isolation |
| `62865c6` | Step 4, native planning |
| `794f1cb` | Step 5, provider adapters |
| `11df720` | Step 6, web client, service, recovery and screenshots |

The report and gate updates follow the implementation as a documentation-only commit.

## 13. Proposed Phase 1.1 validation plan

**Separate approval required. No Phase 1.1 work has begun.** Agree on named endpoints and models, approved synthetic fixture hashes, host-only credential provisioning, exact attempt and cost ceilings, allowed disclosure, retention window and stop conditions. Verify egress and secret handling before any live request. Start with approved discovery, then compare one bounded nonstream and stream case per permitted profile within the agreed ceilings. Disable automatic retries. Stop on budget exhaustion, unexpected destinations, credential echoes, unexplained billing or conflicting capability evidence. Record redacted wire differences, usage provenance and interruption behavior. Review results before enabling any production profile or moving to Phase 2.
