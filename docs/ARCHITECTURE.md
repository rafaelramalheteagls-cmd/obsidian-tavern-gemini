# Architecture recommendation

**Approved architecture.** Use a local modular monolith with one application service and one SQLite writer per data root. The same use cases serve a local web client, a desktop shell and a headless test driver. Keep distribution and operating-system concerns outside the generation loop. The package table defines allowed boundaries. Only packages needed by the current slice are created.

**Assumptions.** A single local owner can have multiple windows. Local disk is available, network may be absent, and a model can run locally or remotely. Sharing, cloud sync, public hosting, concurrent writers on a network share and arbitrary extensions require a separate design. See [decision log](DECISIONS.md) for stack alternatives.

## Approved pnpm workspace

An arrow in the dependency column means a permitted **direct internal import**. Absence forbids an import. Contracts are serialized application boundaries. Domain types are internal and mapped explicitly. External libraries remain subject to the boundary rules.

| Path | Responsibility | May import |
| --- | --- | --- |
| `apps/web` | React views, localized composer, alternatives, render-only stream state, accessibility | `contracts` |
| `apps/server` | Composition root, Fastify boundary, authenticated loopback sessions, transactions, egress, vault and stream lifecycle. Also exports a headless application factory without starting a listener. | `contracts`, `core`, all engines, `provider-gateway`, `compatibility`, `database` |
| `apps/desktop` | Electron main and restricted preload, single-instance lifecycle, launch and supervise packaged local service, native vault broker | `contracts` |
| `packages/contracts` | Versioned DTOs, Zod input/output schemas, error codes and event vocabulary, no domain persistence objects | none |
| `packages/core` | IDs, immutable revision and state values, generation intents, errors, deterministic time/random interfaces and ports for storage, generation and counting | none |
| `packages/chat-engine` | Derive valid operation, base, candidate, draft and commit plan. Check revision preconditions and promotion policy. | `core` |
| `packages/character-engine` | Resolve versioned card, greeting, persona, participant identities and speaker facts | `core` |
| `packages/lore-engine` | Select scan sources, evaluate activations with bounded recursion, produce placement blocks and proposed timer changes | `core` |
| `packages/memory-engine` | Validate source lineage, rank allowed memories, plan invalidations and summary jobs | `core` |
| `packages/world-engine` | Validate typed deltas, reduce a base snapshot, enforce actor knowledge and compute a state digest | `core` |
| `packages/prompt-engine` | Resolve ordered modules over supplied projections, evaluate safe macros, place blocks, budget and trace | `core` |
| `packages/provider-gateway` | Implement generation and counting ports, adapter registry, capability validation, rate queue and normalized events. Receive restricted transport and secret resolver from host. | `core` |
| `packages/compatibility` | Decode foreign data into staged domain values and diagnostics, preserve provenance, project exports. Receive bounded bytes from host. | `core` |
| `packages/database` | Implement repository and transaction ports, migrations, compare-and-swap, outbox and backup | `core` |

**Boundary rules.** Sibling engines exchange values through the application service. No engine accesses a framework, DOM, filesystem, clock, random global, database driver, HTTP stack or provider SDK. Adapter implementations may use their own infrastructure. The browser and desktop never import the server to reach around the process boundary. Test package exports and the import graph in CI, including type-only imports, transitive browser bundles and forbidden deep paths. Keep test drivers in the owning package or a host-side integration suite. An empty directory per future package provides no useful guarantee.

## Execution path

1. An authenticated client submits a versioned command with request ID, branch ID, expected head and epoch, intent, target if applicable, and profile reference. The service validates it, maps localized errors by code and deduplicates retries. It owns the authoritative snapshot. In normal mode an explicitly sent user message is committed once, independently of the reply.
2. Chat resolves history, trigger and state base. Character resolves actor and persona. World projects only facts visible to that actor. Memory selects eligible evidence. Lore scans this frozen input and returns provisional effects. Prompt consumes the projections, model budget and preset revision. See [Prompt engine](PROMPT_ENGINE.md).
3. The gateway validates the final provider projection, reserves an attempt and opens the stream outside any write transaction. The UI receives only sanitized, ordered progress for that run. A disconnect aborts the interactive attempt by default. A reopened window reloads durable state.
4. Chat and World validate a completed candidate against the captured base. A server-side transaction publishes one eligible revision, snapshot and branch change together. An outbox records any follow-up work in the same transaction. [Data model](DATA_MODEL.md) defines why unselected content remains invisible.
5. Workers claim durable jobs idempotently. Derived memories require a second lineage check at publication and retrieval. Failure leaves accepted text intact. The UI can rebuild from the branch query without trusting a client cache.

For a test, construct the service with a deterministic clock, token counter, seed, in-memory repositories and a scripted gateway. Swap in temporary SQLite for transaction tests. No Electron process, browser, actual provider or personal data is needed.

## Deployment, interfaces and failure boundaries

- **Web.** Serve static assets and a versioned API at the same loopback origin. A one-use local bootstrap establishes a short-lived session. Check Host and Origin, CSRF and session on mutations. Stream a bounded response to a generation command and accept an independent idempotent cancel command. Read views by branch and epoch. Return a conflict with current revision IDs on stale input. Do not silently replay a generation.
- **Desktop.** Main launches an isolated service with a private control channel, waits for readiness, then loads the local UI. Only the trusted host can talk to the credential broker. Restrict navigation and preload capabilities. Shut down by refusing new work, cancelling streams, draining short transactions and closing the data root. A second instance reuses the owner or fails safely.
- **Storage.** Use a separate application data root per profile and a temporary root per test. Keep untrusted assets outside static roots and reference them by digest. Use an exclusive owner lock, short writer transactions and consistent backups. Missing vault access disables the affected profile while reading and export remain available. [Security](SECURITY.md) defines trust boundaries.
- **Localization.** Put user-facing strings in English source catalogs keyed by stable IDs. Map typed errors to parameterized messages at the edge. Use locale-aware plural, date, number and direction formatting. Persist UTC instants, original text, Unicode names and explicit story language independently of UI locale. Never translate prompt text, serialized enum values or imported keys implicitly. Exercise a second locale and RTL layout with synthetic content.
- **Observability.** Restrict ordinary diagnostics to locally scoped run IDs, coarse timings, counters, version IDs and reason codes. Keep detailed prompt inspection local and on demand. Network egress is limited to approved profiles and explicit actions. No automatic telemetry.

**Open.** Select the SQLite binding and process packaging after a platform test, select vault provisioning per OS, and decide whether detached background generation is ever needed. These choices do not change the pure engine contracts.

See [deployment modes](SECURITY.md) for the default Local Only service and the future authenticated LAN option. The web interface is responsive and independent of Electron.
