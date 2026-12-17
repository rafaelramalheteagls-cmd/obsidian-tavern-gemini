# Hybrid message rendering

OBS-014.3B.2 · Proposed for review · Design only · [Task](coordination/tasks/OBS-014.3B.2.md)

## Product direction and staged scope
The [owner compatibility principles](research/PRODUCT_COMPATIBILITY_PRINCIPLES.md) and [broad CSS policy](research/CSS_COMPATIBILITY_POLICY.md) govern this design. All narrow allowlists, fixed frame counts, size limits and fallback rules below are initial experimental gates, not permanent product restrictions. Target broad modern CSS and passive HTML parity; expand through evidence-driven tests, including custom properties, selectors, animation, SVG and responsive layouts. Prefer automatic classification and scoped reusable consent over repeated prompts. Do not force OMP conversion. Measure frame sizing, scrolling and caps against representative presets before adopting defaults. Future programmable prompt/response hooks are separate from display projection; preserve original revisions and do not grant renderer prompt authority. See [Prompt Organizer research](research/PROMPT_ORGANIZER.md). No production activation authorized.

## Decision

Keep narrative and native OMP in React. For existing presets that supply their own panel structure, evaluate **one opaque sandbox document per visible compatible message**. Preserve author order, tables, disclosures and eventually broad standards-based styling without requiring OMP conversion. Start with semantic HTML. Defer author styling until the CSP and parser gates below pass. Scripted extensions need their own future capability model. Nothing here enables HTML, changes consent or grants execution.

| Candidate | Benefit | Exposure and cost |
| --- | --- | --- |
| Sanitized nodes in Shadow DOM | Direct node insertion, natural height, integrated focus, cheaper updates | Styles can inherit across the boundary. Shadow DOM shares document authority, resource policy and event paths. A missed active sink runs in the app's security context. Closed roots add no security boundary. |
| Opaque document with empty sandbox permissions | A separate document confines selectors and IDs. Origin isolation and disabled scripts limit damage from a missed rule. | Still permits some requests and self-navigation unless independently prevented. Requires safe serialization, bounded frames, internal scrolling and focus tests. No DOM access for parent measurement. |

The second option buys containment for arbitrary preset structure. Keep the [native proposal](INTERFACE_RENDERING_DESIGN.md) for known schemas and as the low-cost path. If containment or usability fails, keep literal fallback. Do not silently switch to same-document HTML.

## Local integration and trust

Static inspection at `990b15f99aa36b8220c8759cce6816b117a9317f`. [main.tsx](../apps/web/src/main.tsx#L559-L610) appends text per event, snapshots OmpStream, then refreshes the branch and clears previews in finally. [History](../apps/web/src/main.tsx#L697-L746) maps the entire history keyed by message ID, prioritizes structured continuation and OMP, then delegates narrative to local display. Preview changes can rebuild that list. [Greeting, candidate, pending and live rows](../apps/web/src/main.tsx#L1165-L1184) have separate paths. The display window limits work, not total history DOM.

Future web-local contract, with readonly records and exhaustive variants

~~~ts
type Input = { guard: GuardSnapshot, source: string, display: Display }
type Display = { kind: 'original' } | { kind: 'regex', text: string, decisionVersion: string }
type Part = { kind: 'narrative', text: string } | { kind: 'panel', nodes: PassiveNode[] }
type Projection = { kind: 'omp', contract: OmpContract }
  | { kind: 'mixed', parts: Part[], styles: CheckedRule[], losses: Loss[] }
  | { kind: 'literal', reason: Loss }
~~~

GuardSnapshot captures session, branch, head, epoch, ancestry/path, audience, selected revision and alternative, pinned preset revision, policy version, consent generation and expiry. The host retains authority. Only display text and limits enter a parser. PassiveNode is text or a closed tag with tag-specific checked fields and children. CheckedRule contains typed selectors and finite property values. Loss contains a category, count and bounded ordinal path. No arbitrary attributes, HTML strings as trusted output, callbacks, storage, provider, vault, IPC or prompt capability. Validate shapes at every trust boundary. Never persist projections or change source, export bytes, history, commands or Chat Completion.

1. Require accepted, validated, selected, audience-visible history and fresh separate HTML permission, default off. Imports stay inert. Keep existing OMP contracts authoritative for the whole revision, including malformed-field fallback. Never infer OMP from projected text or reinterpret OMP fields. A future composite contract must supply explicit narrative ranges before any such mixing.
2. For ordinary history use original text or the exact authorized isolated Regex result **before** classification. Combined rendering needs explicit permission for that combination. Existing Regex grants alone still produce [NarrativeText](../apps/web/src/LocalDisplay.tsx) only. Never rerun expressions in the browser or chain rendered output back into Regex.
3. Protect fenced and inline code, escapes and literal ranges using [narrative rules](../apps/web/src/narrative-markdown.ts). An unclosed fence protects the remainder. Recognize only balanced, standalone block islands at narrative block boundaries via token offsets. Keep inline tag examples literal. Preserve surrounding Markdown as independent NarrativeText slices. Inside panels text stays text, including Markdown. Associate bounded style blocks only with that message's panels. Reject ambiguous overlaps, parser repairs that move content, orphan styles and malformed islands. No regex-based HTML splitting.
4. With no panel use the current narrative view unchanged. For mixed output, reuse parseNarrative on each narrative slice and map its AST to equivalent fixed semantic elements inside the same frame. Restrict author selectors to panel roots. If equivalent rendering cannot preserve meaning, fall back to the original. Never serialize React output or pass a DOM subtree across origins.

## Construction and denial policy

Assume malicious imported, model and transformed bytes, including crafted parser differences, UI impersonation, resource probes against loopback and layout denial of service.

1. Bound UTF-8 input first. Tokenize and parse into data only, with no DOM, loading hooks, custom elements, plugins, source-map resolution or external I/O. Apply token and tree budgets during construction. Use a terminable local parser worker if synchronous work cannot be bounded. This never replaces the isolated Regex child. Raw input must never reach DOMParser, a template, a live DOM, a stylesheet or srcdoc, even for detection.
2. Check decoded HTML namespace, nesting, text and attributes. Allow paragraphs, headings, div/span, emphasis, lists, pre/code, table sections with scoped headers, labeled meter/progress with finite ranges, details with a leading summary. Require explicit table structure and valid content models. Allow bounded class tokens mapped to generated names. Reject duplicate attributes, IDs/names, events, custom elements, focus overrides, links, controls, forms, embeds, media, base/meta, scripts, templates, SVG and MathML. No URL or reference sinks, including relative, fragment, data, blob, srcset, ping and local files. Textual URLs remain inert. Preserve meaningful unsupported content through fallback.
3. For a later styled phase parse inline declarations and stylesheet blocks separately into data. Reject parse recovery and unknown tokens. **Selectors** allow mapped classes, permitted tag names, child and bounded descendant combinators beneath generated panel roots only. No global selectors, attributes, pseudo-elements, state queries or nesting. **Values** allow finite colors, spacing, wrapping, limited flex/grid tracks and color-only linear gradients. Decode escapes before checks. Bound lengths to 0–32 px for gaps/padding, widths to 100%, grids to six tracks. Reject custom properties, substitution, generated content, positioning, overlays, hidden text, reordering and animation. **Resources** deny all at-rules, URLs, image functions, external fonts and unrecognized functions regardless of spelling. Emit only canonical values from typed fields. No raw CSS interpolation. Unsupported cosmetic declarations may be dropped with a visible loss. Reject unsafe or ambiguous sheets as a unit.
4. Serialize once from validated fields with a fixed document skeleton, explicit end tags, escaped text and quoted attributes. No raw-text elements from content. Reparse with the data parser and require identical normalized structure before the single browser parse. Set sandbox="" and referrerpolicy="no-referrer" before assigning generated srcdoc. Put trusted charset and restrictive CSP before content, with default-src, base-uri and form-action all set to 'none'. Omit permissions, scripts, bridges, external assets and navigation targets. No post-insertion decoding or mutation. Verify browser tree equivalence out of band in tests without granting the app frame access.

[Host CSP](../apps/server/src/http.ts#L125) defaults to self. Inherited policy can block inline frame styles and an inner policy cannot relax it. Start with no CSS sinks. Report style loss and offer original text. Any styled stage must first demonstrate a compatible delivery mechanism under unchanged host restrictions and zero requests. Otherwise it stays blocked. Sandbox and CSP alone cannot guarantee zero fetches or prevent all same-frame navigation.

## Lifecycle and limits

Reuse [display-window](../apps/web/src/display-window.ts) selection, cancellation and freshness checks with independent decisions. Keep at most 12 selected rows, one active projection job and 32 completed entries per window. Limit mounted frames to four nearest visible rows, with narrative fallback elsewhere. No second history store. Cache only bounded data, keyed by full guard, exact display identity including Regex version and depth, parser/policy versions, locale, theme and preferences. Recheck authority before dispatch, cache reveal and atomic commit. Never log keys.

Keep an unchanged frame mounted across unrelated React updates. On exit abort and unmount, retaining only eligible bounded cache entries. Preserve the first visible row offset and reuse the existing shrink-loop guard. On edit, swipe, regeneration, rollback, scope change, hide, expiry, revocation across tabs, failed checks or teardown, invalidate the generation, cancel work, discard frames and cache, and ignore late completions. Broadcast invalidation only. Withdraw inaccessible rows entirely.

No compatibility parsing for greetings, drafts, candidates, pending messages, reasoning, continuation previews or stream chunks. Keep literal streaming and incremental OMP. If profiling warrants coalescing, retain one latest transient preview per run, append every delta in order, schedule at most one visual update per frame and cancel scheduled writes on abort or completion. Immediately refresh on completion. Only the exact refreshed accepted revision can replace the preview.

Provisional per-message ceilings include 32 KiB input, 8 islands, 2,048 tokens, 512 nodes, depth 16, two nested disclosures, 20 × 6 table cells per table, 4 KiB CSS, 32 rules, four selector components, 128 declarations and 64 KiB serialized output. Cap cached encoded data at 1 MiB total, evict oldest unused first. Abort over-budget parsing at 100 ms in a killable context. Browser layout and native memory remain residual risks.

Keep a localized host border label, original toggle and reason outside the frame. Provide exact source as escaped text, without silent truncation. On denial restore only currently authorized views. Use EN/PT-BR frame titles and language, logical reading order, native keyboard disclosure, visible focus and a host escape route. Bound width to the feed and height to 60vh with internal scrolling. Verify touch, zoom and keyboard exit. Host controls never appear inside content. Spoofing within the border remains possible. Keep diagnostics local and categorical, without content, raw errors or identifiers.

## Dependency evidence and staged gates

The [web manifest](../apps/web/package.json) declares none of these candidates. [Local lock](../pnpm-lock.yaml) and installed workspace metadata establish PostCSS availability only. The clean [SillyTavern lock](https://github.com/SillyTavern/SillyTavern/blob/82b64a45c34facbc98ff4b9f33c067d3ccab6a17/package-lock.json) supplies comparison metadata, not approved artifacts.

| Candidate | Evidence and decision |
| --- | --- |
| parse5 7.1.2 | Reference lock MIT, entities ^4.4.0. Evaluate data-only HTML parsing, offset accuracy, early termination and browser bundle cost. No local workspace package found. |
| DOMPurify 3.4.2 | Reference lock MPL-2.0 OR Apache-2.0, optional @types/trusted-types ^2.0.7. Useful for DOM allowlisting, but raw browser parsing cannot meet the pre-fetch guarantee by assumption. Adds a DOM round trip and leaves CSS/resource checks separate. Omit from the initial candidate. No workspace package found. |
| PostCSS 8.5.34 | Installed MIT via Vite 8.4.2, locked nanoid 3.3.20, picocolors 1.1.1 and source-map-js 1.3.0. Structural rules and declarations only. Require dedicated selector and value grammars before use. No verified local selector/value parser pair. Build availability grants no runtime approval. |

No current advisory clearance, full license review, offline reinstall or bundle measurements. [Research](research/REFERENCE_INDEX.md), [findings](research/OBS-RES-002-renderer-findings.md), [lifecycle](research/OBS-RES-002-renderer-lifecycle-addendum.md) and [candidates](research/OBS-RES-002-architecture-candidates.md) inform these choices. The documented upstream application advisory does not establish package safety.

Each stage needs separate dispatch. Targets below are unmeasured.

1. **Dependency review.** Verify exact pins, integrity, license files, transitive advisories, offline artifacts and compressed bundle delta. Require owner approval before any addition. Block on unresolved relevant advisories or unbounded parsing.
2. **Isolated semantic fixtures.** Synthetic quest log, status meter, inventory table, nested details, Markdown around panels, literal fences and native OMP must preserve ordered values and exact originals. Test malformed nesting, namespace changes, entity tricks, events, redirects, DNS hints, loopback pixels, forms and SVG. Instrument before parsing through teardown with browser request interception and independent network denial/observation including DNS. Require zero attempted requests, navigation, script, host or sibling mutations and zero browser tree mismatches.
3. **Separate CSS feasibility.** Require unchanged CSP, responsive flex/grid and gradient fixtures with isolated duplicate classes. Test escaped URLs, imports, fonts, image-set, selector escape, deep nesting, huge tracks and layout loops. In the initial restricted fixture stage CSS tabs, animations and SVG must yield explicit loss or fallback; subsequent expansion gates must test their safe support rather than treat exclusion as final parity. Test each cap at limit and plus one. No partial unsafe commits.
4. **Lifecycle review before any integration.** Exercise 1,000 synthetic rows, 100 scroll/revoke cycles, cache hits, late results, stream cancellation and final flush. Require zero stale reveals, duplicate final commits or surviving frames after teardown, stable unchanged identities, anchor drift ≤2 CSS px and no projection main-thread task ≥50 ms on recorded test hardware. Capture desktop and 320 px mobile EN/PT-BR at normal and 200% zoom. Require no page overflow, trapped focus or missing labels, and manual screen-reader review. Run full offline regressions and verify source/export equality. Production activation, general release and extensions remain separate owner decisions under [SECURITY](SECURITY.md).
