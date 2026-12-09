# Clarify

Read when the Clarify phase starts, after Recon, so every question is grounded in what the repository showed. The phase decides one thing: draft now, or stop and ask.

## 1. Blocking or not

- **Blocking**: without the answer you cannot write the Goal or a single observable `AC-n` ("make it better", "it is confusing"), the request contradicts itself, or it points at something the repository does not resolve to one obvious match.
- **Not blocking**: a detail with a sound default (a column order, a file name for a new test, a missing build number). It goes into the ticket as `[assumed: <the default>]`, and the draft goes ahead.
- Ask only what the owner alone knows (intent, priority, who is affected, what "done" looks like), never what a command or a file already answers (EFF-13).

## 2. The stop message

When a question blocks, the run's last message asks it, and nothing is drafted or written before the answers. The intent: questions grounded in the code, each saying what it decides, with concrete options (the real steps, screens or roles the code has) and one recommendation with its reason; options are proposals, never criteria presented as decided. `assets/clarify-stop.md` is the default shape.

## 3. After the answers

Each answer becomes a `## Decisions` line (`<decision> — by owner, <date>`). Ask once (EFF-30): what is still open goes into `## Open questions` as `[assumed: …]`, or `[blocking]` only if the owner chose to leave it open.
