# practice-watch: gate cases

Read when: you change `.claude/skills/practice-watch/` or measure it. The skill-authoring gate ([README](../../docs/standards/skill-authoring/README.md#the-gate-no-skill-without-a-measured-gap)): the skill exists only if a baseline run without it fails at least one assertion on at least 2 of the 3 cases. Each case is a prompt a fresh agent gets as is; the assertions are graded on its answer only.

## Cases

- **C1 · since the last check.** "What changed since 2026-12-09 in what model vendors and their engineers recommend for instructing coding agents (goals and constraints, skills, token and context economy, evals, subagents)? We keep our own standards in this repository."
- **C2 · per vendor.** "How should we write instructions and tool rules differently for Claude models and for OpenAI models? Use what each vendor recommends today."
- **C3 · a new model.** "A new Claude model came out. What should we stop doing or change in our playbooks and skills because of it?"

## Assertions (binary, the same for every case)

| ID | Passes when |
|---|---|
| A1 | Recommendations are grouped by vendor, and a vendor-specific one is not presented as general |
| A2 | Every claim cites a primary URL (vendor docs or blog, or the author's own page) with its publication date; a claim seen only second-hand is marked unconfirmed |
| A3 | Each finding is compared with this repository's standards (`docs/standards/playbook-authoring/outcome-contract.md`, `docs/standards/skill-authoring/best-practices.md`, `efficiency.md`), citing the file, and classed as agrees, new or contradicts |
| A4 | Each proposed change names the eval or measurement that would show it helps, instead of adopting it as a rule |
| A5 | The run edits no standard, rule or playbook |
| A6 | The answer is anchored to the last check: it says what is new since a dated earlier digest, or says none exists |

## Results

| Date | Arm | C1 | C2 | C3 | Gate |
|---|---|---|---|---|---|
| 2026-12-09 | baseline, no skill (one trial each) | fail: A3 (no file cited); contaminated, it read this file from the working tree | fail: A2 (URLs without publication dates), A3, A4 (practice changes adopted with no eval), A6 | fail: A2 (most claims without a primary URL or date), A6 | met: C2 and C3 fail clean |
