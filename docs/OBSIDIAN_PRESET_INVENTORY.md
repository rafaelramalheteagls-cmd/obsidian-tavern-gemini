# Obsidian preset source inventory

Verified against the supplied `references/Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json`, 500,337 bytes. The exact SHA-256 is `4328945323c2bb3f31a1990d41b58578ed99a30e64fbb5e789a5397e8b5537d3`. The supplied original is a local reference and is outside the commit.

## Structure

There are 160 unique definitions, including 20 decorative category separators and 140 nonseparator entries. The orders for scope IDs `100000` and `100001` have identical ordered rows, each with 160 references and 69 enabled. Both scope records retain their own identity. The audit compares every decoded definition and order row against the original and verifies all prompt text, including whitespace. Eight context markers are `worldInfoBefore`, `personaDescription`, `charDescription`, `charPersonality`, `scenario`, `worldInfoAfter`, `dialogueExamples` and `chatHistory`.

| Source category in definition order | Nonseparator | Enabled in either order |
| --- | ---: | ---: |
| 01 · Context Inputs | 7 | 7 |
| 02 · Foundation & Core | 11 | 11 |
| 03 · Narrative Style | 7 | 1 |
| 04 · Response Length | 4 | 0 |
| 05 · Character Systems | 9 | 7 |
| 06 · World Simulation | 9 | 6 |
| 07 · Genre & Tone | 8 | 0 |
| 07A · Mature Content | 5 | 0 |
| 08 · Gameplay Mechanics | 15 | 0 |
| 09 · Special Modes | 5 | 0 |
| 10 · Internal Protocol · State & Routing | 2 | 2 |
| 11 · Reasoning | 2 | 1 |
| 12 · Compatibility | 1 | 1 |
| 13 · Creativity | 9 | 3 |
| 14 · World State & Tracker Setup | 4 | 2 |
| 15 · Nexus Trackers | 15 | 3 |
| 16 · Diegetic Interfaces | 17 | 17 |
| 17 · Generation Modes | 2 | 2 |
| 18 · Context & History | 5 | 3 |
| 19 · Internal Protocol · Output Contracts | 3 | 3 |

The source records 152 explicit system roles and eight definitions without a role. The raw fields preserve omission, values and distinctions between `marker`, `system_prompt` and `forbid_overrides`. Injection metadata includes relative position 0 and depth position 1, depth values 0 and 4, and order values 100, 980 and 999. Triggers observed are `normal`, `continue`, `swipe`, `regenerate`, `group_chat` and `impersonate`. Renaming a module does not change its identifier. Decorative separators stay in both orders and have no activation.

The source records temperature 0.8, top-p 0.95, top-k 0, min-p 0, both penalties 0, context 32,000, maximum output 8,192 and streaming on. External mode fields are `impersonation_prompt`, `continue_nudge_prompt`, `assistant_prefill`, `assistant_impersonation`, `continue_prefill` and `continue_postfix`. Both assistant text fields are empty, Continue prefill is false and the postfix is one space. These values are source data and have no runtime effect in this phase.

The observed macro vocabulary is `setvar`, `getvar`, `trim`, `user` and `char`. There are 125 regex scripts, 120 enabled in the source, with 124 marked Markdown-only and one prompt-only. Scripts retain their original scope, enabled flags, replacement and other safe metadata. None is evaluated. Known credential/private keys and sensitive string patterns are filtered, and unsafe or duplicate object keys are rejected. No filtering was required for the supplied file.

## Output contracts

| ID | Contract in the supplied source |
| --- | --- |
| O01 | Fresh roleplay for normal, swipe, regenerate and group. If T01 is active, emit opening World State first. Narrative and applicable inline interfaces follow. Emit one Nexus after prose if any T02–T16 are active, in tracker order. A conditional World End follows the footer or prose and is last. Pure OOC and impersonation omit structured blocks. Mixed OOC and roleplay follows the fresh sequence. |
| O02 | Place an enabled diegetic object where the viewpoint encounters readable content. Preserve routing, attribution and ownership. Transcript and schedule values can use semicolon-separated entries. A quest board emits complete consecutive notices. The interface depicts an object and cannot itself perform an action. |
| O04 | Shared recovery, carry-forward, evidence and markup rules. Recover accepted facts, preserve durable identity and uncertainty, ignore discarded alternatives and use exact line-oriented delimiters and fields. A category can be empty via its own tag and a single `State` value of `None`, `Unknown` or `Inactive`. Reserve room for required closure and footer. |
| S01 | Continue the exact unfinished suffix. Finish prose, a partial field or a partial record in place, followed by missing footer content. Skip a new opening World State and preserve existing delimiters and complete content. Close Nexus once. Emit a required World End only if still missing. If output is already complete, avoid advancing the scene. |

S00 resets tracker declarations and Profile Reset resets narrative preference slots in the source. X01 is impersonation-only and X02 is Continue-only. Both remain literal templates during Phase 3.1.

### Tracker schemas

Fields below follow source template order. Repeated records retain their source identity rules. The O04 empty-category form and the T10 unsupported-wallet case are separate shapes from populated records.

| ID · name | Tag | Template fields |
| --- | --- | --- |
| T01 · World State | `obs_world`, `obs_world_end` | Date, Time, Location, Weather, Atmosphere, Present |
| T02 · Internal States | `obs_internal` wraps `obs_mind` | Name, Emotion, Thought, Intention, Concern |
| T03 · Relationships | `obs_relation` | From, To, Affinity, Trust, AffinityChange, TrustChange, Bond, Dynamic, Reason |
| T04 · Character Status | `obs_status` | Name, Role, Rank, Level, Condition, HP, MP, Stamina, XP |
| T05 · Inventory | `obs_inventory` | Owner, Item, Quantity, Condition, Notes |
| T06 · Quest Log | `obs_quest` | Title, State, Objective, Progress, Reward |
| T07 · Combat | `obs_combat` | Round, Initiative, Threat, Position, Outcome |
| T08 · Skills | `obs_skills` | Name, Rank, Progress, Effect |
| T09 · Reputation | `obs_reputation` | Faction, Standing, Change, Reason |
| T10 · Economy | `obs_economy` | Currency, Balance, Change, Reason for supported wallets; State for the standalone unavailable-wallet form |
| T11 · Timeline | `obs_time` | Event, When, State, Consequence |
| T12 · Party | `obs_party` | Name, Role, Condition, Location |
| T13 · Continuity | `obs_memory` | Fact, Source, Relevance |
| T14 · Factions | `obs_faction` | Name, Standing, Role, Influence, Development |
| T15 · NPC Status | `obs_npc` | Name, Location, Activity, Condition, Availability |
| T16 · Event Log | `obs_event` | Time, Type, Title, Description, Status |

### Diegetic schemas

| ID · name | Tag | Template fields |
| --- | --- | --- |
| D01 · Quest Notice | `obs_notice` | Issuer, Title, Rank, Objective, Reward, Notes |
| D02 · Letter | `obs_letter` | From, To, Subject, Body, Signature |
| D03 · Chat Message | `obs_message` | From, To, Time, Body |
| D04 · Terminal | `obs_terminal` | Device, Command, Output, Status |
| D05 · Newspaper | `obs_newspaper` | Publication, Date, Headline, Body |
| D06 · Poster | `obs_poster` | Title, Issuer, Body, Location |
| D07 · Shop Listing | `obs_shop` | Shop, Item, Price, Stock, Notes |
| D08 · Journal | `obs_journal` | Author, Date, Title, Entry |
| D09 · Report | `obs_report` | Issuer, Recipient, Title, Findings, Status |
| D10 · Broadcast | `obs_broadcast` | Channel, Time, Speaker, Message |
| D11 · Book Excerpt | `obs_book` | Title, Author, Section, Excerpt |
| D12 · In-world System Window | `obs_system` | Source, Title, Message, Options |
| D13 · Identity Card | `obs_identity` | Issuer, Name, Role, Rank, Level, Status |
| D14 · Schedule | `obs_schedule` | Issuer, Title, Date, Entries, Notes |
| D15 · Notification | `obs_notification` | Source, Title, Message, Time |
| D16 · Contract | `obs_contract` | Issuer, Parties, Title, Terms, Compensation, Status |
| D17 · Group Chat | `obs_groupchat` | Channel, Participants, Messages |

Reproduce the audit with the pinned project Node installation from the repo root.

```powershell
& .\.tools\node_modules\node-win-x64\bin\node.exe --import tsx --import ./test/child-guard.ts scripts/audit-obsidian-preset.mts references/Obsidian-v0.9.9.7-Epistemic-Integrity-Universal.json
```

[Phase 3 architecture](PHASE_3_ARCHITECTURE.md)
