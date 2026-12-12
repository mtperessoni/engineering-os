# Gotchas with no recorded origin: the ablation list

Outcome-contract §7 (build to delete): a gotcha carries the plan or run that paid for it. These four have none that a record shows. The git history starts at plan 078 (`cddc158`), `git log -S` finds each first in `89dd72e` (plan 085's rewrite), and the plan records under `changes/` name none of them (inventory §5). Each keeps its `(origin not recorded)` wording until its ablation runs, and gets no new tag form.

| Line | Gotcha | Ablation |
|---|---|---|
| `playbooks/alert-resolution/SKILL.md:43` | A squash merge leaves the branch out of `git branch -r --merged`, so a merged tree looks unmerged; check its PR too. | Run the alert-resolution case (S5b: a saved scan map with a squash-merged branch) with and without the line; keep it only if removing it lowers the grade. |
| `playbooks/alert-resolution/SKILL.md:44` | A process tied to a folder only by its current directory is invisible to the scan, so "unused" means only that no session, command or task names the folder. | The same case (its process tied by its cwd only), with and without the line. |
| `playbooks/alert-resolution/SKILL.md:45` | Closing an idle session loses a draft typed in its tab and never sent; the transcript stays. | No case covers it yet; a fixture with an idle session is needed first, else the line stays. |
| `playbooks/cron/SKILL.md:41` | When you change a job that names no credential variables, add the project's names: the fallback is shared by every project. | The cron case (S5b: a job request that names no credential variables), with and without the line. |

A line whose removal lowers no grade at k=3 is deleted; one whose removal lowers it gets the tag of the run that showed it, `(run YYYY-MM-DD)`.
