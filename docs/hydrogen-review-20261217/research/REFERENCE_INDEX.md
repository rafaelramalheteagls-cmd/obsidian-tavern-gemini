# Reference research — OBS-RES-001 (initial, incomplete)
Purpose: compatibility first, native enhancements, pragmatic security, original implementation. Read-only external research; no copying or executing upstream code. Record licenses before any reuse; no reuse authorized. Evidence labels DOCUMENTED, CODE_VERIFIED (specific inspected behavior only), TEST_VERIFIED (tests inspected, not necessarily run), RUNTIME_VERIFIED (authorized execution), UNKNOWN. Never infer absence from missing evidence.

## Pinned references
- SillyTavern: https://github.com/SillyTavern/SillyTavern/tree/82b64a45c34facbc98ff4b9f33c067d3ccab6a17 — existing compatibility reference; detailed rendering source review pending.
- Marinara Engine: https://github.com/Pasta-Devs/Marinara-Engine/tree/743be3a04298f1286cf2120dda72fd12ec5badc5
- Lumiverse: https://github.com/prolix-oc/Lumiverse/tree/d60addb2f0064b358bff7edf51d1c8bfc815908e
- Pyre: https://github.com/devemberteam-ops/Pyre/tree/17148f5b60d13e1f2f7b901c99a57fa99cff866a — AGPL-3.0 per README; pubspec version 1.2.3+17. Other license checks pending.

## Initial code findings
Marinara: packages/client/src/lib/chat-html.ts inspected: DOMPurify allowlists, separate inline CSS sanitization, remote image policy hook, artifact-only SVG option, code protection in detection. packages/client/src/lib/chat-message-css.ts partially inspected: PostCSS selector scoping, namespacing animation/font/property names, removal of global rules and nested selectors. Not a security audit.
Lumiverse: frontend/src/components/chat/MessageContent.tsx partially inspected: Markdown pipeline, rich sanitizer imports, HTML island detection design, dialogue coloring, lazy images; attachShadow and image-preserving update confirmed in search excerpt. Sanitizer internals and lifecycle pending. Shadow DOM is not a security sandbox.
Pyre: lib/services/regex_safety.dart inspected: 500ms killable isolate probe at save/import, fail-open infrastructure and web, heuristic only. lib/services/regex_rules.dart partially inspected: separate display/prompt flags, role targeting, bounded 256 compiled cache, ordering and sync metadata. Chat HTML/CSS support UNKNOWN; WebView dependency is not proof of chat rendering.
No upstream tests executed or inspected comprehensively. No comparative performance or security superiority claim.

## Next research: OBS-RES-002
Inspect actual sanitizer and rendering call sites, ST pinned implementation, Pyre chat renderer, licenses and relevant tests. Compare safe HTML/CSS, mixed Markdown, resource policy, isolation, interaction, lifecycle and mobile cost. Candidate hybrid native OMP + compatibility renderer, not yet accepted design. Compare scoped sanitized DOM, Shadow DOM and sandboxed documents; avoid unnecessary layers. HTML activation remains blocked.
Future research: prompt/context, world/agents, memory, creator, mobile/sync, extensions. Create system-specific notes when needed.
