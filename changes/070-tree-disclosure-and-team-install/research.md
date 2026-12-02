# Plan 070 research

> Load this when you need the source behind a decision of [plan 070](plan.md). Three web research passes of 2026-12-02; claims a pass could not verify are marked.

## Contents

[1. Eval-driven development](#1-eval-driven-development) · [2. Context engineering beyond what Core does](#2-context-engineering-beyond-what-core-does) · [3. Agent security and team rollout](#3-agent-security-and-team-rollout)

## 1. Eval-driven development

- The loop: real traces, open then axial coding, a failure taxonomy with counts, one binary grader per failure, a regression set, the change, a re-run. At least 30 traces coded by a person before using an AI's codes. Source: hamel.dev evals FAQ.
- Anthropic's terms (task, trial, transcript, outcome, grader, harness, suite); start with 20 to 50 tasks from real failures; capability evals graduate into regression suites near 100 %. Source: anthropic.com/engineering/demystifying-evals-for-ai-agents.
- A record is evaluable when it has: run and session ids, who ran it, the input and base commit, model per agent, skill version (hash), the trajectory, the outcome state, an outcome label, grader verdicts with the grader version, human feedback, usage (tokens, cost, time, turns), and a back-link from any regression case it produced (`source_trace_id`). Sources: Anthropic (above); hamel.dev; OpenTelemetry GenAI semantic conventions (status Development).
- Keep out of git: raw transcripts, screenshots, video, HAR and browser traces, bulk logs, unredacted content; keep in git: small redacted datasets, graders, labels, taxonomy, per-run summaries. Redact on the client before data leaves. Sources: Langfuse masking docs; LangSmith masking docs; the in/out split is the research pass's inference, no single source states it.
- Datasets from production: flagged traces become candidates; one dataset per behaviour; retire items whose behaviour is gone, never because they pass. Source: langfuse.com golden-dataset guide.

What Core already does (confirmed): verbatim owner answers, contract graders, calibrated judges (`calibrate.mjs`, never yet run on labels), two-arm runner with pass^k, `run-audit` with open and axial coding; digests hold models, skill versions and usage. Missing: actor, trajectory after the 30-day transcript cleanup, `source_run` on cases.

## 2. Context engineering beyond what Core does

- Keep references one level deep from the entry file; Claude may read a twice-referenced file only partly. Files over 100 lines get a table of contents. Source: platform.claude.com agent-skills best practices.
- A small always-loaded pointer map beat skills loaded on demand in Vercel's agent evals (self-reported numbers). Source: vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals.
- Near-miss passages on the same topic hurt more than unrelated text; never load sibling docs "just in case". Source: trychroma.com/research/context-rot.
- Key facts at the top or the end of a file (U-shaped recall); after compaction only the start of a skill may survive. Sources: TACL 2024 "Lost in the middle"; code.claude.com/docs/en/skills.
- Measure retrieval: cases that should and should not hit a file or a skill, with a baseline without the material; watch the real reading path (files never opened, files always re-read). Source: Anthropic skill best practices; code.claude.com/docs/en/skills.
- `last_reviewed` apart from the modification date, with an owner. Sources: Optimism curation policy; Microsoft hve-core docs.
- Context files can cost more than they help when long. Source: arxiv.org/abs/2602.11988 (AGENTbench; wording differs between versions).
- No source gives a maximum index length or tree depth; plan 070 D2's numbers are ours and slice 3 measures them.

## 3. Agent security and team rollout

- Remove one leg of the lethal trifecta per phase (private data, untrusted content, a way out); Meta's Rule of Two: at most two of untrusted input, sensitive access, outward action. Sources: simonwillison.net 2025-06-16; ai.meta.com/blog/practical-ai-agent-security (read through secondary coverage).
- Plugins run with the developer's rights; their hooks run outside the sandbox; auto-update replaces reviewed files. Pin versions, review hooks and scripts. Sources: code.claude.com/docs/en/plugins/security; OWASP MCP Top 10 (MCP04).
- Release channels: two marketplaces on different refs; stable pinned; rollback by moving the ref. Source: code.claude.com/docs/en/plugins/org.
- Version skills with semver and a changelog, each release gated on evals. Source: vendor blogs (PromptLayer); a convention, not a standard.
- Measure outcomes, not activity: DORA 2025 AI capabilities model; DX utilisation, impact and cost; no lines of code or acceptance rate as productivity (Thoughtworks Radar). Self-report misleads (METR 2025; METR's 2026 update calls the 19 % figure historical).
- Approval fatigue: users accept 93 % of permission prompts; keep a hard human floor for irreversible or outward actions and review results. Source: anthropic.com/engineering/claude-code-auto-mode.
- `AGENTS.md` as the cross-tool entry, `CLAUDE.md` pointing to it; agent files under `CODEOWNERS`. Sources: agents.md; GitHub Well-Architected governing agents.
- Claude Code's OpenTelemetry export attaches `user.email` when known, with no setting to drop it; content logging is off by default. Source: code.claude.com/docs/en/monitoring-usage.
