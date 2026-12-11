# Phase 3.7 Prompt Inspector Pro

Tavern provides an inline Quick Inspector and a lazy-loaded Prompt Inspector Pro workspace. The desktop view includes section navigation and optional fullscreen. The mobile view occupies the screen and uses a localized section selector. Both present the existing compiler output, budget, activation decisions and immutable bindings.

## Inspection architecture

| Artifact | How it is displayed |
| --- | --- |
| Activation-only preview | The existing activation planner returns named decisions for the pinned order and operation. The UI shows that no message plan exists. |
| Compilation preview | The existing preflight compiler runs against an isolated snapshot. A draft preview never creates a live approval or proves provider receipt. The local send path still checks an explicitly reviewed compilation fingerprint. |
| Supervised review | The existing authorization workflow still pins the destination, credential status, timeout, parameters and reviewed body. The Inspector shows the exact wire roles, message and body fingerprints and the one-use send control. |
| Blocked compilation | Grouped severity and category, with stable codes and expandable sources. A blocked artifact has no request body. |
| Retained request | Exact application artifact held in memory after the observed gateway invocation. A separate historical view shows transport observations when available. The interface distinguishes invocation from an observed HTTP response. |

The compiled view presents retained canonical messages before wire-role normalization and same-role joins. Projection consumes the existing request builder and Gateway body projector. The UI shows final provider roles and the exact projected request parameters. An in-process gateway shows completion parameters under a local-gateway label. The Inspector adds no authorization headers or destination credentials to the message and parameter artifact.

Module IDs and friendly names follow the frozen compilation trace. Source navigation uses retained emitted positions, including merged rows with multiple sources. The Macro Trace reads safe declaration and evaluation metadata and estimates. It never re-executes macro templates or displays their values. Budget partitions reconcile with the estimated input. Removed history is grouped into turn units within the selected policy. Effective settings show each value's source and capability assumptions.

The OMP view lists the pinned output sequence, World State policy, Nexus conditions, tracker and diegetic schemas and Continue or Impersonate requirements. Historical OMP diagnostics interpret the saved visible response using its pinned contract. They supply structural evidence without a claim about narrative truth.

## Local comparison

The comparison endpoint copies one guarded narrative snapshot for both sides and uses the same draft and synthetic turn key. Each side can select a strategy, preset revision and order, model revision, operation and budget policy. Different operations apply their normal lineage rules. Both sides go through the existing preflight compiler. Comparison leaves the active branch, session configuration, model library, live access and request counters intact.

The result shows token and count changes, changed activation decisions, context selection, effective parameters and diagnostics. It compares projected message contents and roles by stable source identity and occurrence where the trace supplies one. Rows without source identity use a labeled positional fallback. Excerpts are bounded to 400 characters and the first 200 message differences. A blocked side has no sequence to compare. Equal counts or hashes of unrelated artifacts supply no semantic evidence.

The offline audit reproduced both strategies on both original Obsidian v0.9.9.7 scopes using the supplied file's pinned SHA-256. The audited source fixture produced no literal projected message changes. The deliberately conflicting synthetic fixture produced nine changes per scope. Both audits produced identical JSON on repeat and zero dispatches. The review fixture contains identifiers, hashes, estimates and difference metadata. [Sanitized comparison fixtures](evidence/phase-3/3.7/COMPARISON_FIXTURES.json)

## Historical evidence

Historical Attempts covers the selected branch and saved replies in its session. It reads stored attempt outcomes and original character, persona, preset and model bindings where available. Accepted swipes, regenerated and continued replies have their own evidence. Cancelled or failed attempts are visible when the attempt reached storage. Preflight refusals before an attempt is created are reported by the current Inspector.

The inspection cache holds at most 12 entries and keeps exact prompt/request artifacts up to 524,288 serialized UTF-16 code units each. Recent summaries use the same bounds. Content is scoped to the paired owner. Original request text is unavailable after restart, eviction or a new pairing. Persisted provenance, including saved model and budget evidence where available, remains readable. Transport and usage are shown only while retained and never reconstructed by recompiling. SQLite remains at schema v5, with no full prompt or reasoning persistence.

## Export security

The default versioned JSON download is built in the browser from an allowlist and capped at 256 KiB. It exports identifiers, fingerprints, ledgers, activation and macro metadata, capability assumptions and sanitized diagnostics. It omits visible messages, private notes, configuration prose, raw credentials, headers, grants, pairing data and private reasoning. Per-section count limits bound larger diagnostic summaries. Download uses a local Blob and makes no network request.

Full visible messages are only copied through separate explicit controls. The UI discloses that these copies include narrative content. Copying redacts recognized credential and pairing patterns. On-screen canonical and projected content and the request fingerprints continue to describe the original reviewed artifact.

## Performance and verification

| Check | Exact result |
| --- | --- |
| TypeScript and package boundaries | Passed |
| Vitest | 214 passed in 29 files in 8.93 s, zero failures or skips |
| Playwright | 18 passed in 57.0 s, one Chrome worker, zero failures or skips |
| Production build | 144 modules in 731 ms, 483.44 kB main chunk, no chunk warning |
| Reference comparison | Two original scopes and two synthetic scopes, byte-identical replay |
| Actual screenshots | 20 desktop and mobile captures |
| External inference, discovery and tokenizer downloads | 0 |

The main JavaScript entry is 483.44 kB, down from 499.99 kB in Phase 3.6. The separate lazy-loaded Inspector chunk is 62.25 kB, or 18.91 kB gzip. Compare and History load their data only when opened. Long code wraps in place and the app uses native focus, keyboard navigation and an accessible mobile section selector. [Exact commands and results](evidence/phase-3/3.7/TEST_RESULTS.md) · [Screenshot index](evidence/phase-3/3.7/INDEX.md)

## Known limitations

- Exact historical content and transient usage or transport depend on the bounded memory cache. Old attempt formats can lack model or usage metadata.
- Provider message compatibility and token estimates remain subject to the Phase 3.6 verification limits. No external provider receipt or remotely verified capability is established.
- Positional comparison is a fallback for messages with no recorded stable source. Comparison excerpts do not replace the full inspected views.
- Copy redaction covers recognized patterns. Treat copied narrative as user content. The default export excludes narrative entirely.
- OMP structure does not establish state or narrative truth. The existing World and Memory boundaries still apply.

## Local commit history

- `c874dec` recorded the accepted Phase 3.6 verification.
- `2011368` implements and tests Prompt Inspector Pro.
- The local commit titled “Record Phase 3.7 Inspector verification and review evidence” adds this report, fixtures and captures.
