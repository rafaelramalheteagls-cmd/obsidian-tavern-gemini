# Instructions for Obsidian Tavern

## Current scope

Phase 3 usability hotfixes and offline verification are authorized when explicitly requested. No owner live activation, real provider requests, remote discovery, LAN exposure, pushing or Phase 4 work without separate approval.

## Project boundaries

- Work inside the independent Obsidian Tavern repository. Keep Obsidian Preset, both Laboratory workspaces and the user's SillyTavern installation unchanged. Never use a personal installation as a test target.
- Use public SillyTavern behavior and file formats as references. Record the version, full SHA and evidence when updating the baseline. Do not copy upstream implementation, assets, prompts or tests. Verify licensing and provenance of future dependencies and fixtures.
- Keep technical writing, identifiers, internal schemas and future source code in English. Prepare user-visible strings for localization. Preserve the language and bytes of authorized user content where safe.
- Mark facts, assumptions, recommendations and pending decisions distinctly. Document stack changes and tradeoffs in the [decision log](docs/DECISIONS.md). Never silently change the scope of a compatibility claim.

## Engineering invariants for approved future work

- Keep domain engines deterministic and headlessly testable. Respect the [dependency table](docs/ARCHITECTURE.md). Chat Completion is the primary provider abstraction.
- Keep stored credentials on the trusted host. The paired API Connections page may submit an unsaved key to the protected vault endpoint. Do not log credentials, headers, private prompts, reasoning, conversation content or raw provider errors.
- Use isolated temporary data roots, fake providers and original synthetic fixtures by default. Live tests require authorized data, endpoint and budget. Do not run a paid generation or publish an artifact implicitly.
- Only accepted, validated revisions can affect narrative state. Guard publication by head and epoch. Verify ancestry and audience for retrieved memory. Preserve alternative histories and reject late results.
- Treat imports as untrusted data. Preserve safe unknowns, report losses and keep executable behavior inert until separately supported and authorized. Refer to [Security](docs/SECURITY.md) and the [matrix](docs/COMPATIBILITY_MATRIX.md).
- Follow [Test strategy](docs/TEST_STRATEGY.md) for future work. Report checks actually run, their outcomes, skipped checks and relevant limitations. Keep unrelated files and private data out of commits.

## Product usability

Ordinary application operations must be accessible through the graphical interface with sensible defaults. Development-stage safeguards and diagnostic controls must not become mandatory steps in everyday user workflows. Preserve security internally and expose advanced controls only where they provide meaningful user value.

## Mandatory UI review evidence

Every phase that changes the UI requires actual desktop and mobile screenshots from the running application, an indexed reproduction guide and sanitized offline test evidence. Follow [the development workflow](docs/TEST_STRATEGY.md). A phase is not ready for review without real screenshots or an explicitly documented capture blocker. Never substitute generated images or conceal defects.
