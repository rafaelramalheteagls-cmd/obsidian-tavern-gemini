# Obsidian Tavern · Phase 2 report

Phase 2 delivers a customizable workspace, character and persona libraries, Chronicles campaign and session management, and verified character card exchange. This report covers the offline scope on 10 December 2026. The manual Phase 2 checklist and prior live owner work remain separate.

## Implementation and change history

| Increment | Implementation | Verification |
| --- | --- | --- |
| 2.1 · Workspace and navigation | `092adbf` | `0c37888` |
| 2.2 · Character library and editor | `02827b2` | `7acf01e` |
| 2.3 · Persona manager | `34338de` | `ca38078` |
| 2.4 · Campaign and session manager | `1e3dabc` | `359896c` |
| 2.5 · Character card compatibility | `6c9d2d1` | `9e32952` |
| 2.6 · Appearance and consolidation | `12901f7` | Phase 2 review report commit |

Phase 2.6 adds narrative font, font size, line height, reading width and image visibility to the persisted preferences. Appearance has a live sample and a section reset. Workspace exposes both panel widths, collapsed states and Focus mode, with a separate reset. Mobile drawer navigation moves keyboard focus to the destination heading. Settings shortcuts focus their section, and long campaign and card content can wrap within the workspace. Browser controls and fixture content preserve the dark/copper theme and established narrative typography defaults.

[Consolidated progress](PHASE_2_PROGRESS.md) · [Architectural decisions](DECISIONS.md)

## Architecture and data model

The existing web client and single application service serve all Phase 2 workflows. Characters and personas have stable IDs and immutable revisions. Chronicles associates each session with its existing narrative story ID. Configuration revisions and attempts preserve exact character and persona bindings. The existing Prompt Engine uses explicit public field projections and the existing context budget. The compatibility adapter stages untrusted card data and saves source metadata with the character revision after confirmation. Local images use the shared normalized, content-addressed store. Workspace preferences use the existing validated local JSON document with a browser cache. New keys default on read, so Phase 2.6 requires no SQLite migration.

## Migration results

| Fixture | Offline result |
| --- | --- |
| SQLite v1 · existing conversations and backup | In-place migration and backup restore preserved narrative data and enabled the character library. |
| SQLite v2 · characters and chronicles | Migration added persona entities and defaults. Character revisions and stories remained readable. A v3 backup retained pinned persona bindings. |
| SQLite v3 · existing stories and attempts | Migration to v4 placed existing stories in Unfiled chronicles and preserved histories and references. Prior remembered live authorizations stayed inactive and validation reservations were preserved in the fixture. |
| Workspace preferences · prior JSON shape | Retained layout, language and live disclosure state. Added defaults for typography and visibility. Browser verification covered reload, restart, reset and reopening the saved chronicle. |

Migration evidence uses synthetic databases and backups. The owner's real data root was outside this verification.

## Acceptance gates

| Gate | Offline result | Evidence |
| --- | --- | --- |
| AC2.01 · Functional character library | Pass | Creation, search, grid and list render in `characters.spec.ts`. |
| AC2.02 · Character CRUD, duplication and archival | Pass | Create, read, edit, duplicate, archive and restore. Archive is reversible and preserves referenced revisions. Permanent deletion is outside the workflow. |
| AC2.03 · Character and persona revision history | Pass | Repository and browser tests inspect prior versions and pin existing sessions. |
| AC2.04 · Tags, favorites, collections and filtering | Pass | Character selection operations, many-to-many memberships and filter views. |
| AC2.05 · Persona management | Pass | Create and edit, duplicate, archive and restore, search, revision history and global default priority. |
| AC2.06 · Independent campaigns and sessions | Pass | Distinct sessions and histories, greeting choices, archive safeguards, configuration revisions and existing branch operations. |
| AC2.07 · Prompt Engine integration | Pass | Synthetic projections verify bound revisions, historical speaker provenance, budget enforcement and note exclusion. |
| AC2.08 · Card import and export compatibility | Pass for documented subset | Native JSON, V2 JSON/static PNG and verified V3 JSON/static PNG fields, including warnings and semantic reimport. |
| AC2.09 · Secure local asset storage | Pass | Image signatures, dimensions and decode bounds, normalization, path validation and historical reference checks. |
| AC2.10 · Existing data preserved through migrations | Pass on fixtures | Tested original v1, v2 and v3 schemas, backup restore and preserved history. |
| AC2.11 · Responsive customizable workspace | Pass | Keyboard and pointer resize, collapsed panels, mobile drawers, Focus, typography and visibility persistence. |
| AC2.12 · Organized settings | Pass | Connections, Generation, Live Access, Appearance, Workspace, Language and Advanced. |
| AC2.13 · English and Brazilian Portuguese | Pass on exercised routes | Both locales exercised in settings, chat and primary destinations. Browser-provided file controls use browser or OS localization. |
| AC2.14 · Existing regression tests preserved | Pass | All 129 prior Vitest and 11 prior Playwright cases retained. |
| AC2.15 · Actual visual evidence | Pass | 28 actual offline browser captures indexed with reproduction steps and viewports. |

## Compatibility and security

V2 and V3 adapters retain supported creator metadata, greetings, embedded lore and safe unknown data for semantic reimport. Imported overrides, scripts, linked assets and lore activation remain inert. V3-to-V2 conversion explains omitted fields before download. Native JSON is text and metadata only. PNG output normalizes artwork. CHARX, animated PNG and byte-for-byte preservation are outside the verified scope. [Compatibility matrix](COMPATIBILITY_MATRIX.md)

Paired loopback routes and CSRF checks protect character, image, card and preference writes. Offline tests exercise invalid inputs, protected local assets, secret canaries, export scoping and private-note exclusion. Presentation settings use allowlisted values and system font stacks. They do not change the prompt, provider profiles or authorization. No inference provider was contacted. The package contains only allowlisted review documents and synthetic screenshots.

## Verification

[Exact test commands and outputs](PHASE_2_TEST_RESULTS.md) · [Visual evidence index](evidence/phase-2/2.6/INDEX.md) · [Manual checklist](PHASE_2_MANUAL_CHECKLIST.md)

## Limits and open owner work

The checks use the offline demo and mock transports. Mobile evidence uses browser viewport emulation. Live-provider behavior, native mobile and desktop packaging, assistive technology interoperability beyond the exercised browser keyboard controls, and a full external reference compatibility run remain outside this review. The current branch selection is cached per browser origin. If a restart chooses a different loopback port, resume a saved session from Chronicles.

The Phase 1.3 backlog still calls for owner observation of live Continue and cancellation, Regenerate versus private alternatives and zero-cost swipe selection, impersonation and partial recovery, and live access permissions, counters, expiry, revocation, reactivation and restart. [Outstanding owner checklist](PHASE_1_3_FOLLOWUP_BACKLOG.md#outstanding-owner-live-validation)

Phase 2 is ready for owner review against the documented offline gates. Phase 3 requires separate approval.
