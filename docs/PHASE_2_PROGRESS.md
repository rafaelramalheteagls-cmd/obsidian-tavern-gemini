# Obsidian Tavern · Phase 2 progress

## 2.1 · Workspace & Navigation

Implemented and verified offline on 10 December 2026. Implementation commit `092adbf`.

- Home resumes the current chronicle or starts a new one. Chronicles hosts the existing narrative workspace. Settings uses persistent primary navigation and in-page sections for Connections, Generation, Live Access, Appearance, Workspace, Language and Advanced. Characters and Personas are marked as planned.
- The left panel collapses to a desktop navigation rail. Both desktop panels resize by pointer or keyboard. Focus mode hides panels and preserves their widths and visibility settings. Mobile uses separate drawers with Escape dismissal and focus return.
- Panel widths, focus mode, narrative width, language and authorization disclosure preference are saved locally per data root through the paired session. These preferences survive reload and a fresh launch on a new loopback port. Session details use the current title, branch, message and swipe counts, provider profile and actual generation mode.
- The chat retains the dark and copper palette, Georgia narrative text and English and Brazilian Portuguese UI. Message actions have higher contrast, visible grouping and 44 px mobile targets. Live authorization details can collapse in place. Existing generation, approval and storage semantics are unchanged.

### Verification

| Check | Exact result |
| --- | --- |
| `.\tavern.cmd check` | TypeScript and package boundaries passed |
| `.\tavern.cmd run build` | Vite production build passed, 117 modules |
| `.\tavern.cmd test` | 106 passed across 15 files in 5.85 s |
| `.\tavern.cmd run browser` | 7 passed in 23.1 s, one Chrome worker |
| Native captures | 7 verified against Playwright originals |

All 106 original Vitest cases and six original browser workflows were retained. Two browser assertions were adapted for explicit Settings route persistence and safe route fragments after the pairing fragment is removed. The new case exercises Home, Chronicles, Settings, browser history, resizing, focus, reload, relaunch, drawer focus and existing chat. The existing mock-live workflow also verifies collapsing and expanding authorization details. External provider calls during verification **0**.

### Limits and follow-up

Desktop panel resizing uses four widths per side. Mobile evidence is viewport emulation. Settings sections are in-page destinations, and provider fields share one save action so partially edited settings stay together. Workspace preferences are local to the Tavern data root. There is no cross-device sync. Character and persona editing remains outside this increment.

[Desktop and mobile evidence](evidence/phase-2/2.1/INDEX.md) · [Preserved Phase 1.3 backlog and owner validation items](PHASE_1_3_FOLLOWUP_BACKLOG.md)

Phase 2.2 awaits separate approval.


## 2.2 · Character Library & Editor

Implemented and verified offline on 10 December 2026. Implementation commit `02827b2`.

- Characters is now a workspace route. The library supports grid and list views, search, kind and tag filters, favorites, sorting, recently played, and collections with many-to-many membership. Selected visible cards can be duplicated, archived, restored, favorited or moved into or out of collections.
- The editor separates Identity, Definition, Greetings, Advanced, Lorebook and Metadata. It validates fields and JSON, reports approximate token counts for prompt fields, guards unsaved changes, and provides read-only revision history. The four character kinds are organizational labels.
- New chronicles pin a character revision. Edits leave older revisions and their chronicles intact. The prompt planner uses explicitly allowed fields. Private notes, creator notes, extensions and embedded lorebook entries remain local. Alternate greetings are retained and the first message is used for new chronicles.
- Schema v2 adds separate library tables to the existing SQLite database. A fixture built from the v1 table definitions verifies in-place migration and restore while keeping a conversation and its accepted reply unchanged.
- The server validates still PNG, JPEG and WebP input up to 20 MiB and 8192 × 8192 pixels. Sharp normalizes uploads to metadata-free WebP with a 2560 px output edge limit. Content-addressed files are outside SQLite. Deletion refuses assets referenced by any historical revision. [Backup procedure](OPERATIONS.md#character-library-backup)

### Verification

| Check | Exact result |
| --- | --- |
| `.\tavern.cmd check` | TypeScript and package boundaries passed |
| `.\tavern.cmd run build` | Vite production build passed, 119 modules |
| `.\tavern.cmd test` | 113 passed across 16 files in 4.98 s |
| `.\tavern.cmd run browser` | 8 passed in 24.6 s, one Chrome worker |
| Native captures | 12 verified byte for byte against Playwright originals |

The earlier 106 Vitest and seven Playwright cases were retained. The existing workspace assertions now recognize the active Characters route. New coverage exercises schema and revision validation, collection operations, pinned plans and note exclusion, v1 migration, SQLite backup and reopen, image limits and reference safety, HTTP protection and the library and editor in desktop and mobile browser layouts. Model provider requests during development and verification **0**. Installing the pinned image decoder accessed the package registry.

### Limits and follow-up

Embedded lorebooks and extensions are preserved as JSON and stay inactive. The greeting selector, character imports and persona editing are outside this increment. The demo still generates scripted ferry replies. Real model behavior with custom cards remains untested. Organizing tags, favorites, archives and collections changes library state without rewriting card content. Images must accompany database backups separately. The editor can explicitly clean up unused uploads during the editing session. Mobile validation used Chromium viewport emulation.

[Screenshot index](evidence/phase-2/2.2/INDEX.md) · [Phase 1.3 follow-up backlog](PHASE_1_3_FOLLOWUP_BACKLOG.md)

Phase 2.3 awaits separate approval.


## 2.3 · Persona Manager

Implemented and verified offline on 10 December 2026. Implementation commit `34338de`.

- Personas is a desktop and mobile workspace route with a searchable library, tag and archive filters, creation, editing, duplication, archive and restore. Personas have stable IDs and immutable profile revisions. The editor protects unsaved changes and exposes read-only revision history.
- Global default selection applies to future chronicles. The application service resolves an eligible session override first, then campaign default, global default and explicit absence. Missing and archived entries are skipped. Each new chronicle saves the resolved revision and source. Existing chronicles keep their binding across edits, default changes, archive, restart and command replay. Legacy chronicles keep their earlier prompt projection.
- The planner projects only name, description, background, appearance and personality for personas. Private notes, organizational tags and avatars remain local. Avatars reuse the validated shared image store, including protection for files referenced by any saved revision.
- Schema v3 adds persona, persona revision and global default records. Migration from v2 preserves characters and chronicles. Existing v1 migration coverage remains in the suite. A restored v3 backup retains the default and pinned chronicle binding.

### Verification

| Check | Exact result |
| --- | --- |
| `.\tavern.cmd check` | TypeScript and package boundaries passed |
| `.\tavern.cmd run build` | Vite production build passed, 120 modules |
| `.\tavern.cmd test` | 118 passed across 17 files in 4.39 s |
| `.\tavern.cmd run browser` | 9 passed in 26.5 s, one Chrome worker |
| Native captures | 6 verified byte for byte against Playwright originals |

All 113 prior Vitest and eight prior browser cases were retained. Workspace assertions reflect the new Personas route. New coverage checks resolution order, pinning, restore, archive behavior, prompt privacy, image reference safety and desktop and mobile management. No external model provider requests occurred.

### Limits and follow-up

Session override and campaign default are application-service inputs for Phase 2.4. Only the global default has a control in this increment. Old chronicles and the automatic ferry sample retain their prior built-in traveler profile. Mobile evidence uses browser viewport emulation. Avatar files are backed up alongside SQLite using the shared local image procedure.

[Persona screenshot index](evidence/phase-2/2.3/INDEX.md) · [Persona backup and default behavior](OPERATIONS.md#persona-defaults-and-backup)

Phase 2.4 awaits separate approval.


## 2.4 · Campaign & Session Manager

Implemented and verified offline on 10 December 2026. Implementation commit `1e3dabc`.

- Home lists recent campaigns. Chronicles supports creating, searching, sorting, renaming, archiving and restoring campaigns with optional local covers and pinned character and persona defaults.
- A session uses its existing Chat Engine story identity. The manager creates and resumes sessions, moves them between campaigns, renames them, and opens existing branches. New sessions can use the first greeting, an alternate greeting or an empty conversation.
- Explicit character or persona changes append a configuration revision. New attempts pin it, while existing replies keep their original configuration and speaker attribution. Partial resumption keeps its source attempt's configuration. The chosen opening text stays pinned. Prompt projection uses the same context budget, provider gateway and narrative commands. Campaigns and sessions keep separate story histories.
- A preferred provider is advisory when opening a session. Applying it uses ordinary connection selection and authorization rules. Campaign archives remain readable, with generation and changes blocked until restore.
- Schema v4 wraps existing stories in Unfiled chronicles and preserves their branches, snapshots, alternatives, messages and attempts. The migration is transactional. Earlier remembered grants are ignored in this release. Existing validation reservations are preserved. [Operations and backup procedure](OPERATIONS.md#campaigns-and-sessions)

### Verification

| Check | Exact result |
| --- | --- |
| `.\tavern.cmd check` | TypeScript and package boundaries passed |
| `.\tavern.cmd run build` | Vite production build passed, 121 modules |
| `.\tavern.cmd test` | 123 passed across 18 files in 5.95 s |
| `.\tavern.cmd run browser` | 10 passed in 31.8 s, one Chrome worker |
| Native captures | 7 verified byte for byte against Playwright originals |

All prior 118 Vitest and nine Playwright cases were retained. Earlier migration fixtures were kept at their original schema versions, and the browser route allowlist now includes the dedicated chat route. New coverage includes campaign and session isolation, controlled opening projection, immutable attempt bindings, alternative and swipe behavior, partial resume, regeneration, impersonation, branching, editing, cancellation, archive safeguards, v3 migration and legacy live-access refusal. The original BeaverNet review fixture still produces its documented wire hashes. External provider calls **0**.

### Limits and follow-up

Legacy attempts predate explicit configuration pointers. Their original story bindings are preserved, and the UI associates them with the migrated baseline. The fixture gateway remains scripted. Mobile captures use viewport emulation. Automatic cross-session memory is outside this increment. These checks establish Tavern behavior within its own prompt contract and leave SillyTavern parity unverified.

[Campaign and session screenshot index](evidence/phase-2/2.4/INDEX.md) · [Preserved owner validation backlog](PHASE_1_3_FOLLOWUP_BACKLOG.md)

Phase 2.5 is recorded below.



## 2.5 · Character Card Compatibility

Implemented and verified offline on 10 December 2026. Implementation commit `6c9d2d1`.

- Characters can import and export native Tavern character JSON, Character Card V2 JSON and static PNG, and the verified subset of V3 JSON and static PNG. Supported text, Unicode, greetings, embedded lorebooks, creator metadata and safe unknown fields carry through semantic reimports.
- Imports validate and stage the file in memory for review. Possible duplicates require a choice between a new character and a new revision of a reviewed match. Updating preserves prior revisions and their pinned sessions. Source metadata is stored in the existing revision JSON.
- Exports require a format review before download. The review identifies omitted V3 fields, image conversions and other losses. Character exports exclude private notes and local application records, and filter recognized credential and executable data.

### Verification

| Check | Exact result |
| --- | --- |
| `.\tavern.cmd check` | TypeScript and package boundaries passed |
| `.\tavern.cmd run build` | Vite production build passed, 122 modules |
| `.\tavern.cmd test` | 129 passed across 19 files in 5.64 s |
| `.\tavern.cmd run browser` | 11 passed in 32.6 s, one Chrome worker |
| Screenshots | 6 byte-identical copies of actual browser captures, five desktop and one mobile |

All 123 prior Vitest and ten prior Playwright cases were retained. New synthetic checks cover JSON and PNG parsing, verified V3 variants and explicit V2 fallback, malformed JSON and PNG metadata, size limits, extension and lore preservation, privacy, revision updates, semantic reimports and the browser review flows. Inference provider requests **0**.

### Limits

V3 support is limited to the fields and encodings in the compatibility matrix. Linked assets, lore triggers, group-only greetings, script extensions and imported prompt overrides stay inactive. Native JSON omits image assets. PNG uses normalized artwork or a reported placeholder and discards original ancillary chunks. CHARX, APNG and byte-for-byte round trips are outside this increment. The mobile capture uses viewport emulation.

[Compatibility matrix](COMPATIBILITY_MATRIX.md) · [Screenshot index](evidence/phase-2/2.5/INDEX.md) · [Preserved owner validation backlog](PHASE_1_3_FOLLOWUP_BACKLOG.md)

Phase 2.6 is recorded below.



## 2.6 · Appearance & Consolidation

Implemented and verified offline on 10 December 2026. Implementation commit `12901f7`.

- Appearance adds local narrative font, size, line height, maximum width and visibility controls with a live preview. Workspace exposes panel widths, collapsed states and Focus mode. Each section resets independently.
- The existing preference document accepts older records and supplies defaults for the new values. Reload and restart preserve the new choices without rewriting narrative or authorization data.
- Mobile drawer navigation restores focus to the destination. The settings header follows the workspace layout and section shortcuts focus their sections. Character selection targets are larger on mobile. Campaign and card layouts wrap long content, and remaining demo and built-in branch labels are localized.

| Check | Exact result |
| --- | --- |
| `.\tavern.cmd check` | TypeScript and package boundaries passed |
| `.\tavern.cmd run build` | Vite production build passed, 122 modules in 227 ms |
| `.\tavern.cmd test` | 129 passed across 19 files in 5.72 s |
| `.\tavern.cmd run browser` | 12 passed in 36.3 s with one Chrome worker |
| Visual evidence | 28 actual screenshots, verified byte for byte against Playwright originals |

Existing regression cases were retained. The added case covers older preferences, live preview, visibility, section resets, persistence across restart, mobile route focus and bilingual workflows. No inference provider was contacted. A restart with a new loopback port may require resuming a session from Chronicles because the active branch is cached per browser origin. Mobile evidence uses viewport emulation.

[Phase 2 report](PHASE_2_REPORT.md) · [Exact test results](PHASE_2_TEST_RESULTS.md) · [Visual evidence](evidence/phase-2/2.6/INDEX.md)

Phase 3 awaits separate approval.
