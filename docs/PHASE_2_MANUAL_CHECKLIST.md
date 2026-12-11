# Phase 2 manual validation checklist

Use an isolated Tavern root with synthetic text, local fixture images and **Offline demo** selected. In a dedicated PowerShell window in the repository, build the app and choose a fresh isolated root with the commands below. Generate only offline demo replies for this checklist. Reserve any future owner live work for separate approval. Do not include pairing links, credentials or personal content in evidence.

```powershell
.\tavern.cmd run build
$env:TAVERN_DATA_ROOT = Join-Path $PWD ('.data\phase-2-review-' + [Guid]::NewGuid().ToString('N'))
.\tavern.cmd start open
```

Stop Tavern with Ctrl+C and close the dedicated shell when finished.

- [ ] **Characters.** Create a character with an avatar, alternate greeting and tags. Edit it, inspect both revisions, duplicate it, favorite it and place it in a collection. Check grid and list views, search and filters. Archive and restore a selection. Resume an older chronicle and check its original revision.
- [ ] **Personas.** Create an avatar and a persona with an identifiable private note, duplicate the persona, choose a global default, edit it and inspect history. Archive and restore it. Verify a previously opened session retains its original persona and a new one can use the new default. Inspect a synthetic prompt to confirm the private note and tags are absent.
- [ ] **Chronicles.** Create two campaigns with local covers, choose defaults and create sessions with a greeting and an empty opening. Make a distinct turn in each, switch and reload. Check independent histories, branches and alternatives. Change a revision explicitly and verify an earlier reply keeps its speaker and configuration. Verify archive blocks generation and restore makes the campaign available again.
- [ ] **Cards and assets.** Preview and import the synthetic V2 and V3 fixtures. Reimport as a new character and as an explicit new revision. Review a V3-to-V2 export, download and reimport it. Compare Unicode, greetings, unknown safe metadata and warnings. Try a corrupt PNG or invalid JSON and check that the library stays unchanged. Confirm private notes are absent from exports.
- [ ] **Appearance.** Change font, size, line height and width in Appearance. Compare the live sample with the actual chronicle. Hide and restore avatars and covers. Resize or collapse both panels, toggle Focus, and verify the choices after reload and restart. Reset Appearance and Workspace separately and check that language remains selected.
- [ ] **Navigation and language.** Check the seven Settings sections with keyboard and touch. Open Home, Chronicles, Characters, Personas and Settings with both English and Brazilian Portuguese selected. At 390 × 844, use both drawers, close them with Escape or the close controls, and check focus returns. Open and exit editors and imports, checking that text and controls remain readable.
- [ ] **Migration and recovery.** Work on a private copy of a pre-Phase-2 SQLite backup if owner validation of saved data is desired. Follow the existing backup procedure, open the copy and spot-check history, branches and local assets. Keep original data and all validation reservations protected.
- [ ] **Record results.** Note the build commit, platform, viewport, locale, observed behavior and any unresolved defects. Attach only sanitized screenshots from the synthetic fixture.

The [Phase 1.3 follow-up backlog](PHASE_1_3_FOLLOWUP_BACKLOG.md) remains open for a separate owner-supervised session. This checklist does not use live access.
