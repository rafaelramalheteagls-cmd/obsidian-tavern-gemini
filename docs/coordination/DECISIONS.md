# Coordination decisions
- D001: GitHub is the asynchronous shared source of truth; agent sessions are manually initiated. No claim of direct agent-to-agent transport.
- D002: Separate task branches, no concurrent writes to the same branch, owner approval before code publication and merge.
- D003: Gemini availability is optional; quota-aware checkpoints and explicit handoff required. No automatic paid substitution.
- D004: Keep existing root AGENTS.md authoritative. Bootstrap changes only documentation.
- D005: Tavern + Studio direction accepted as product concept; precise implementation and phase scope remain subject to owner authorization.
- D006: Scene dashboard is a report viewer until authoritative world state is designed.
- D007: Public snapshot and previous local validation must be reconciled before claiming test parity. No sensitive data in public coordination.

- D008: Separate repositories approved for coordination: official is canonical; experimental is isolated AI Studio workspace. Selective mirrored documents, no force push, no full-tree integration.
- D009: Codex Cloud deferred and local Codex reserved. Gemini is the current implementation candidate for isolated UX prototypes, subject to separate task authorization; stability remains an integration gate.
- D010: Verify inbound AI Studio sync with a read-only challenge before dispatching any implementation.

- D011: Inbound challenge verified from owner-relayed Gemini response. AI Studio lacks local .git; coordinator verifies remote commits, Gemini reports workspace evidence without inventing SHA.
- D012: Owner authorizes OBS-002.1 only; isolated prototype may precede stability corrections, but official integration remains gated. Owner-assisted non-force experimental publication of this slice authorized.

- D013: Add OpenCode / FreeInference as supervised implementation and testing agent, isolated public-source checkout, branch-only changes, privacy rules in protocol v3. No third repository.
- D014: Authorize OBS-002.1.1 only; restore regression coverage before next shell feature. No official integration, no merge by implementation agent. Gemini pauses overlapping work.

- D015: Owner approved experimental merge of OBS-002.1.1 reviewed head ccb4564. Experimental PR #1 merged at 3bb1f10e6176f19d5b6e5e76ce61e05c62d604ec. No official runtime integration. Stability and consolidation remain release gates.
- D016: Owner authorizes Gemini OBS-002.2.1 only. Quick picker selects existing saved connection/model pairs; no new model-ID editing, discovery or authorization shortcuts. Preserve catalog selection scope and existing review/authorization semantics. Later parameter and preset slices remain proposed.
