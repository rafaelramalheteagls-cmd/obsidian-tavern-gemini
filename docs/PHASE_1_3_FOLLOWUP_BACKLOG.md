# Future UI and performance backlog

Recorded during Phase 1.3 owner validation. The owner review findings below are proposals for later work.

## Interface

- Preserve the dark and copper identity and the existing responsive mobile layout.
- Preserve the narrative typography as the default and allow future customization.
- Improve desktop space utilization and let the owner adjust narrative width.
- Prepare collapsible navigation and contextual side panels.
- Group API settings into Connection, Generation, Live Access and Advanced.
- Improve message action contrast, discoverability and touch targets.
- Expand the Prompt Inspector during Phase 3.

## Performance

- Evaluate incremental persistence to reduce the work needed to publish or select a revision.
- Evaluate indexed ancestry queries for history, branch and context loading.
- Evaluate virtualized conversation rendering for long histories.
- Compare future changes against the existing fixtures and raw Phase 1.3 results. [Benchmark data](evidence/phase-1.3/benchmark.json)


## Outstanding owner live validation

The offline workspace work keeps these items open for a separately approved owner session.

- Observe Continue streaming inline and confirm the original survives Stop and reload.
- Compare immediate Regenerate selection with New alternative review. Verify choosing existing swipes leaves the request allowance unchanged.
- Verify impersonation, cancellation and partial recovery under the approved live scope.
- Record operation permissions, counters, expiry, revocation, reactivation and restart behavior. Return the practice profile to Offline demo.
- Use the existing synthetic practice conversation and the [corrections checklist](PHASE_1_3_CORRECTIONS.md).

## Outstanding Phase 3 owner checks

- Verify the available provider route, permitted usage, role placement, limits and observable streaming behavior for the dedicated synthetic Phase 3 campaign.
- Confirm live OMP adherence, reasoning isolation, restart and revocation from the application. Retain any incomplete or malformed response only as sanitized evidence of the observed result.
- Review real-world readability of long module edits, large Inspector comparisons and structured blocks on touch devices. Base any performance work on the preserved benchmark data and an explicitly approved workload.
- Keep the Phase 2 owner checklist open. [Phase 2 checklist](PHASE_2_MANUAL_CHECKLIST.md) · [Phase 3 checklist](PHASE_3_MANUAL_CHECKLIST.md)
