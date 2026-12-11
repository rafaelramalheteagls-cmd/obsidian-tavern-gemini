# Project vision

**User mandate.** Obsidian Tavern is an independent local-first AI roleplay workspace in the Obsidian ecosystem. It should let a writer sustain a long-running story, understand why a model saw particular information, and explore alternatives without losing the original timeline.

## What a writer should be able to do

- **Explore a different choice.** Generate three replies, choose one, and return later to another. Each future sees only its own facts and memories.
- **Repair continuity.** Edit an earlier event and inspect which later summaries and character knowledge are no longer supported. Keep the old path available.
- **Explain a request.** Inspect which character, persona, lore entries, modules and prior turns consumed the context window, including reasons for omissions.
- **Move between providers.** Keep the story and reusable prompt definitions while switching an approved Chat Completion profile. Surface any capability mismatch before sending.
- **Keep control of private work.** Read, edit, branch and export on a local machine without a network connection. Make remote disclosure a visible, deliberate action.
- **Test changes.** Run deterministic scenarios headlessly, separate structural defects from subjective narrative quality and compare versioned evidence.

## Independence

SillyTavern provides behavior and interchange references. Tavern will have its own implementation, internal model, data root and release cycle. The Obsidian Preset continues to develop as a separate artifact. Obsidian Laboratory remains an independent validation environment. No runtime dependency, shared private database, personal installation scan, automatic migration or modification of either project is planned.

**Proposed direction.** Make structured narrative state authoritative only after validation and acceptance. Keep prompt serialization, visible prose and structured facts separate. Start with a small deterministic loop. Add deeper memory and compatibility only when evidence supports them.

**Assumptions to validate.** The first user is a single local owner. Desktop and browser views share the same application service. Long-form text and Chat Completions are the first workflow. Remote hosting, synchronization, multiplayer, extension execution, managed inference and media generation are outside the proposed first phase.

Success means a discarded future cannot be recalled on the active path, a failed request cannot destroy the selected reply, an offline restart recovers accepted state, and an import can explain what it preserved or lost. See [Requirements](REQUIREMENTS.md) and the [approval gate](ROADMAP.md).
