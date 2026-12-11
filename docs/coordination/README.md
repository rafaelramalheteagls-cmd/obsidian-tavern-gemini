# Obsidian Agent Coordination
This is an asynchronous, human-triggered coordination workspace, not a running multi-agent service. Read root AGENTS.md first. Its restrictions take precedence.
Start with [PROJECT_STATE](PROJECT_STATE.md), [TASK_QUEUE](TASK_QUEUE.md), [AGENT_PROTOCOL](AGENT_PROTOCOL.md), and [ROADMAP](ROADMAP.md). Decisions live in [DECISIONS](DECISIONS.md). Each inbox is an entry point; task reports are append-only named files under reports/<agent>/.
Owner approves scope, publishing code and merges. ChatGPT coordinates; Codex implements and tests locally; Gemini provides optional independent review and visual prototypes. No agent may approve its own work as independent review.
Public repository: publish only sanitized technical summaries, synthetic fixtures and approved source changes. No keys, private prompts, personal chats, local paths, account quotas, raw provider errors or personal databases.
Bootstrap is documentation only; no runtime changes or automatic dispatch. Verify the exact base commit before doing work. If AI Studio cannot sync branches or write reports, export a sanitized patch/report for owner or coordinator to transfer. Never claim a sync occurred without evidence.

## Two-repository workspace
The [official repository](https://github.com/rafaelramalheteagls-cmd/obsidian-tavern) is canonical for decisions, tasks and release code. The [experimental repository](https://github.com/rafaelramalheteagls-cmd/obsidian-tavern-gemini) is the Gemini AI Studio workspace. This directory is mirrored there by the coordinator; experimental reports may be copied back after review. Read AGENT_PROTOCOL.md v3 before starting. Only the owner initiates AI sessions; no direct message delivery or automatic monitoring is implied.

OpenCode (FreeInference) is a supervised implementation/test agent. Use only isolated public-source checkout, dedicated experimental task branches and approved offline tasks. See inbox/opencode.md.
