# Obsidian Tavern

An independent, local-first AI roleplay platform built around a modular Chat Completion engine, versioned conversations and persistent narrative state.

**Phase 1.3 · Live Chat Usability.** Fresh installations start in demo. A saved profile supports either single-request review or explicit, limited reusable authorization. [Review the implementation](docs/PHASE_1_3_REPORT.md) and the [owner checklist](docs/PHASE_1_3_MANUAL_CHECKLIST.md) before live use.

Start with **[Windows setup, launch and recovery](docs/OPERATIONS.md)**. In PowerShell, run `.\tavern.cmd bootstrap`, `.\tavern.cmd install --frozen-lockfile`, `.\tavern.cmd run build` and `.\tavern.cmd start`. Open the single-use local link printed by the server. After installation, double-click `Start Tavern.cmd` for ordinary use. On Windows, `.\tavern.cmd start open` opens and pairs the default browser directly.

See the **[Phase 1 acceptance report](docs/PHASE_1_REPORT.md)** for checks, scope and limitations. The [Phase 0 report](docs/PHASE_0_REPORT.md) records the original audit and proposal.

## Design in brief

The application stores accepted story revisions locally. Alternative replies can share a past while keeping their effects separate. A headless service coordinates pure engines and a replaceable provider gateway. The browser receives safe progress and accepted views. Credentials stay in a trusted host process.

SillyTavern is a behavioral and format reference. Obsidian Preset and Obsidian Laboratory remain independent projects with separate data and development cycles. Format compatibility is unvalidated.

## Reading guide

| Question | Documents |
| --- | --- |
| What problem are we solving? | [Project vision](docs/PROJECT_VISION.md) · [Requirements](docs/REQUIREMENTS.md) |
| What was inspected? | [SillyTavern audit](docs/UPSTREAM_AUDIT.md) · [Obsidian references](docs/OBSIDIAN_REFERENCES.md) |
| How would the system fit together? | [Architecture](docs/ARCHITECTURE.md) · [Data model](docs/DATA_MODEL.md) · [Decision log and stack evaluation](docs/DECISIONS.md) |
| How would generation work? | [Prompt engine](docs/PROMPT_ENGINE.md) · [Provider Gateway](docs/PROVIDER_GATEWAY.md) |
| What can safely cross a boundary? | [Compatibility matrix](docs/COMPATIBILITY_MATRIX.md) · [Security and licensing](docs/SECURITY.md) |
| How would we verify and deliver it? | [Test strategy](docs/TEST_STRATEGY.md) · [Roadmap and acceptance criteria](docs/ROADMAP.md) |

Read [AGENTS.md](AGENTS.md) before contributing. Verified facts in the audit and ecosystem record are scoped to the sources described there. Design documents contain proposals unless they identify a project mandate. No distribution license has been selected.
