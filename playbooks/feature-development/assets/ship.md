# Ship: {ticket key} {one-line title}

Read when: the Ship phase starts. Fill it into `sheets/ship.md`, in the owner's language, with the bodies in English, and drop this line and every slot that does not apply. Each fact line ends with its label. Time is the progress line's and the summary message's (`shared/final-message.md`), not a line here.

**Safe to ship:** {yes | no}, the answer to the choices below: {why, in one line} ({label}, citing the evidence ID behind it)
**Proof at {repo}@{sha12}:** `checks.mjs proof` {clean | what it names}; open on the G3.4 line: {each item | none} ({label})
**ACs:** {confirmed}/{total} mapped to a test green at that SHA, from `verification/ac-matrix.md`; open until you answer: {each proxy-proved row or manual check, numbered, with what would confirm it | none} ({label})
**Design:** {source by role: {n}/{m} screens, states and breakpoints proved by parity specs; not covered: {each, with its reason | none}; differences: one numbered question per frame | no design source: the UI was not compared with a design, you decide whether that is acceptable | no user-facing UI} ({label})
**Side effects checked:** {the callers, flows and saved data checked, and how}; not checked: {what | nothing} ({label})
**Tests:** related tests, type check, lint and build {result}; e2e {result, flows}; module tests {result, failures also at the base}{; full suite, on the owner's request, {result}}; not run: {each check not bound | none} ({label})
**Review:** {n}/3 at {sha12}; open findings {none | list} ({label})
**QA:** {the judge's verdict line}; findings left open: {each F<n>, judged severity and cause, one line; one a user would see is a numbered choice: A) fix it B) ship it as a known limitation | none} ({label})
**Base:** {repo: {pr_base} at {sha12}; merge base equals it; only this run's commits} ({label})
**Flags and deploy order:** {keys and defaults; producer before consumer} ({label})
**Blocked:** {item: what is missing | none} ({label})
**Not done:** {item, estimate | none} ({label})
**Left the machine so far:** {none, or each action} ({label})

Choices (A yes, B yes with your edits, C no; a B is shown again before it runs):
1. Push {branch} of {repository}.
2. Open the PR of {repository}: base {pr_base}, head {branch}, title {title}.
   Body (`ship/pr-{repository}.md`, in full):
     {what it does}; ACs {n}/{n}; tests added and run; flags and deploy order; ticket {key}
3. Offer: a ticket comment. Its body (`ship/ticket-comment.md`, at most 15 lines) is rendered only when you ask or the project's conventions say the team comments, and shown before it posts. Unanswered, it is C.
   {Rendered: what was built and the PR link; AC n/n; what QA checks, with which flags, tenant and role; deploy order; what is not done}
4.{n} {Only when real} Upload {media file} to {ticket | PR}. A) B) C)
   {On A: once the read-back confirms, delete the local file from vault evidence ([outward.md §5 step 4]).}

Group line: "all A" answers items 1, 2, 3 as drafted; each 4.{n} is answered separately since it deletes a file on confirmation. Nothing runs before your answer, except push and PR under your standing plan answer (`shared/sheets.md` §5a): then the sheet opens with "Running push and PR as you asked at the plan; reply to stop" and only the comment waits. At G4.4 of a hyper run (`shared/hyper.md` §3), the push and the PR (ready or draft, as that section says) run that way too, the line reads "as hyper mode asked", and the **Assumed decisions** list of its §2 opens the items.
