# Agent memory: published practice, December 2026

> Load this when you need the reason or the source behind a rule of the test memory (`playbooks/_shared/knowledge.md` §11), or when you revise it. "B5" and "B6" below are boundaries of a tests contract later replaced by `docs/standards/working-defaults.md` §8.

Read on 2026-12-10 for plan 079 (its section "Memory practice this plan follows"); this note is that reading's home, so the plan is not the only place that holds the sources. Labels: [verified-source] for a page read on its publisher's site in that reading. Most sources are 2025 and 2026 preprints measured on their own benchmarks, so each one is a reason for a design choice, not a measured promise for a project's kit; the kit's own gain against a stateless baseline is not measured yet.

## TL;DR

- Store what the environment will not tell the agent again (strategies, tested rules, traps), never state a tool can read in one call: indiscriminate logging was the main failure.
- A memory is a prediction: it carries the rule, how it is known to be true and its traps, because a wrong note is read and trusted even against contrary evidence.
- One page per entity survives concurrent writers; a shared table loses facts.
- Read memory first and just in time; write progress as it is learned; update by deltas, never by whole rewrites.
- Executable, reusable routines beat prose; plain lexical retrieval matches elaborate hierarchies; consolidate offline against ground truth; forget on purpose.
- Measure memory against a stateless baseline on the same task, by outcome.

## Implications for the Engineering OS

| Practice | Source | How Core follows it |
|---|---|---|
| Store what the environment will not tell you again: strategies, tested rules, traps. State a tool reads each turn goes stale and costs context; indiscriminate logging was the main failure (413 files earned 1 badge, 9 files earned 4) [verified-source] | Anthropic, *Components of agent memory* (2026-11-06) | The write filter (`knowledge.md` §11, B5): the way to find a thing, never the thing itself (a data recipe, never a record id) |
| A memory is a prediction: the rule, how the agent knows it is true, and its traps. A wrong note is read and trusted, even against contrary evidence [verified-source] | Anthropic (same) | Every fact line carries its proof line; an unproven or old fact reaches the agent as a `lead`, never as a fact |
| One page per entity, not a shared table: under concurrent writers a shared table kept 41 of 57 facts, one page per entity kept 57 of 57 [verified-source] | Anthropic (same) | One file per area in the kit (`areas/<tag>.md`), with `catalog.md` generated from them |
| Read memory first: prompting the model to read its memory before acting nearly doubled its score. Read just in time, the slice the step needs [verified-source] | Anthropic (same); Claude memory tool docs | B6: a tests agent's first read is the brief of each touched area; a file the brief names is read only when a step needs it |
| Write progress as you go: the context can be reset at any moment [verified-source] | Claude memory tool docs | B5 and the run's kit worktree: a fact is committed when it is learned, not at the retro |
| Update by deltas, never by rewriting the whole context: whole rewrites collapse it into thinner summaries, and repeated consolidation loses detail [verified-source] | ACE (ICLR 2026); memory canonicalization and drift preprint (2026) | `npm run learn` appends one fact to one area file; knowledge keeps NOOP, ADD, UPDATE and SUPERSEDE; nothing rewrites a whole file |
| Reusable routines induced from past runs, built on each other [verified-source] | Agent Workflow Memory (ICML 2025) | Executable memory first: capabilities, recipes and page objects, with recipes that call capabilities |
| Consolidate offline, checked against the transcripts as ground truth, not inside the task [verified-source] | Anthropic ("dreaming"); Letta, sleep-time compute | The Kit retro's merge and `run-audit`, on the owner's request, never scheduled; the audit checks that the facts a run learned reached the kit (`log.mjs signals --kit`) |
| Forget on purpose: drop what is not read, cap sizes [verified-source] | Claude memory tool docs | `npm run brief -- all` reports each area's size, lead facts and dangling traps; a harvest retires them by superseding, never by deletion |
| Simple lexical retrieval matches more elaborate memory hierarchies [verified-source] | Memanto (2026); LoCoMo and LongMemEval results | No embeddings and no database: area keys, code-path globs and the plain-text index (`docs/architecture/knowledge-lifecycle.md` §6 keeps the upgrade trigger) |
| Explain what memory is for: a narrow mandate ("record only failures") cut a strong model's memory gain [verified-source] | Anthropic, *Components of agent memory* | B5 states the purpose (never discover the same thing twice) and the filter, never a list of the only kinds allowed |
| Measure the gain against a stateless baseline on the same task, by outcome, not by how much was written [verified-source] | Anthropic (same); VibeMemBench (2026) | Not done yet: plan 079's eval arm against a kit at its template was dropped by the owner, so the gain stays unmeasured |

## Sources

- [Anthropic: Components of agent memory](https://anthropic.com/engineering/components-of-agent-memory)
- [Claude memory tool docs](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool)
- [Anthropic: context management](https://www.anthropic.com/news/context-management)
- [ACE: Agentic Context Engineering (arXiv 2510.04618)](https://arxiv.org/abs/2510.04618)
- [Agent Workflow Memory (arXiv 2409.07429)](https://arxiv.org/abs/2409.07429)
- [Letta: sleep-time compute](https://letta.com/blog/sleep-time-compute)
- [Memory canonicalization and drift (arXiv 2610.05124)](https://arxiv.org/pdf/2610.05124)
- [Memanto (arXiv 2604.22085)](https://arxiv.org/pdf/2604.22085)
- [VibeMemBench (arXiv 2609.23570)](https://arxiv.org/pdf/2609.23570)
- [Rethinking Memory Mechanisms of Foundation Agents (arXiv 2602.06052)](https://arxiv.org/html/2602.06052v3)
