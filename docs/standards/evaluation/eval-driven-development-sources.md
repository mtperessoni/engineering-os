# Eval-driven development: sources

> Load this when you need the evidence behind a practice of [eval-driven-development.md](eval-driven-development.md), or before changing one.

Tags: [verified-source] = read in full on 2026-11-10; [secondary] = from a summary or a search result.

| Source | What it gave the standard |
|---|---|
| Anthropic, "Demystifying evals for AI agents" (2026-01-09), https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents [verified-source] | Terms; three grader kinds; capability and regression suites and graduation; pass@k and pass^k; 20 to 50 cases from real failures; reference solutions; isolated trials; grade the outcome, not the path; read transcripts; saturation; eval-driven development |
| Anthropic docs, "Define success criteria" and "Develop tests", https://platform.claude.com/docs/en/test-and-evaluate/develop-tests [secondary] | Measurable success criteria; cases that mirror the real distribution, edge cases included; AI-generated cases from a seed set |
| E. Miller (Anthropic), "Adding Error Bars to Evals", arXiv 2411.00640 [secondary] | Report the standard error and the number of cases; clustered cases widen the error |
| B. Xia et al., "Evaluation-Driven Development and Operations of LLM Agents", arXiv 2411.13768 [verified-source, first part] | Offline and field evaluation in one loop; a versioned change linked to its evidence; re-evaluation on the same slices; humans for the uncertain cases; periodic judge calibration |
| S. Yao et al., "τ-bench", ICLR 2025, arXiv 2406.12045 [secondary] | pass^k as the reliability measure; grading the final state against the goal state |
| S. Shankar et al., "Who Validates the Validators?", UIST 2024, arXiv 2404.12272 [secondary] | Criteria drift: criteria come out of reading outputs; align AI graders with human judgment |
| M. Zhuge et al., "Agent-as-a-Judge", arXiv 2410.10934 [secondary] | A judge agent with tools that grades the whole trajectory agrees with humans more than a judge that reads only the output |
| H. Husain and S. Shankar, evals FAQ, https://hamel.dev/blog/posts/evals-faq/ [verified-source, three pages] | Error analysis with open and axial coding; saturation; binary over Likert; TPR and TNR with a train, dev and test split; the first-failure matrix; the first upstream failure |
| OpenAI, agent evals, trace grading and the evaluation flywheel cookbook, https://developers.openai.com/api/docs/guides/agent-evals/ [verified-source] | Start from traces, then datasets; analyse, measure, improve; about 50 failing traces labelled first; a 20/40/40 judge split |
| DeepLearning.AI, "Evaluating and Improving Agentic Applications", https://www.deeplearning.ai/courses/evaluating-and-improving-agentic-applications [secondary] | Versions compared on the same cases; field failures turned into regression cases |
| Own evidence: the first dry run of `tools/eval/collect.mjs` over sixteen field runs (2026-11-10) [verified-source] | An edit before the go-ahead is often the playbook's own reproduction work, so it goes to the judge; three runs failed `validate`, two final messages had unlabelled facts |
