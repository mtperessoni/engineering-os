# Ship: {ticket key} {one-line title}

Read when: the Ship phase starts. Fill it into `sheets/ship.md`, in the owner's language, with the bodies in English, and drop this line and every slot that does not apply. Each fact line ends with its label.

**Safe to ship:** {yes | no}, the answer to the choices below: {why, in one line} ({label}, citing the evidence ID behind it)
**ACs at {repo}@{sha12}:** {confirmed}/{total} confirmed, from `verification/ac-matrix.md`; open until you answer: {each proxy-proved row or visual difference, numbered, with what would confirm it | none} ({label})
**Side effects checked:** {the callers, flows and saved data checked, and how}; not checked: {what | nothing} ({label})
**Tests:** unit and integration {result}; e2e {result, flows}; full suite {result, failures also at the base} ({label})
**Review:** {n}/3; open findings {none | list} ({label})
**QA:** {the judge's verdict line}; findings left open: {each F<n>, judged severity and cause, one line; one a user would see is a numbered choice: A) fix it B) ship it as a known limitation | none} ({label})
**Base:** {repo: {pr_base} at {sha12}; merge base equals it; only this run's commits} ({label})
**Flags and deploy order:** {keys and defaults; producer before consumer} ({label})
**Blocked:** {item: what is missing | none} ({label})
**Not done:** {item, estimate | none} ({label})
**Left the machine so far:** {none, or each action} ({label})
**Time:** {spent} min of the {estimate} min estimate ({label})

Choices (A yes, B yes with your edits, C no; a B is shown again before it runs):
1. Push {branch} of {repository}.
2. Open the PR of {repository}: base {pr_base}, head {branch}, title {title}.
   Body (`ship/pr-{repository}.md`, in full):
     {what it does}; ACs {n}/{n}; tests added and run; flags and deploy order; ticket {key}
3. Offer: a ticket comment with the result and the PR link. Its body (`ship/ticket-comment.md`, at most 15 lines) is rendered here only when you ask for it or the project's conventions say the team comments; on A it is shown before it posts. Left unanswered it is C and holds nothing open.
   {When rendered: what was built and the PR link; AC n/n; what QA checks, with which flags, tenant and role; deploy order; what is not done}
4.{n} {Only when real} Upload {media file} to {ticket | PR}. A) B) C)
   {On A: once the read-back confirms, delete the local file from vault evidence ([outward.md §5 step 4]).}

Group line: "all A" answers items 1, 2, 3 as drafted; each 4.{n} is answered separately since it deletes a file on confirmation. Nothing runs before your answer, except push and PR when your plan answer asked for the PR in this session and the conditions of Ship hold: then the sheet opens with "Running push and PR as you asked at the plan; reply to stop" and only the comment waits. At G4.4 of a hyper run (`shared/hyper.md` §3), the push and the PR (ready or draft, as that section says) run that way too, the line reads "as hyper mode asked", and the **Assumed decisions** list of its §2 opens the items.
