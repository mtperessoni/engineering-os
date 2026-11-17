# Clarify

Read when the Clarify phase starts, after Recon, so every question is grounded in what the repository showed. The phase decides one thing: draft now, or stop and ask.

## 1. Blocking or not

- **Blocking**: without the answer you cannot write the Goal or a single observable `AC-n` ("make it better", "it is confusing"), the request contradicts itself, or it points at something the repository does not resolve to one obvious match.
- **Not blocking**: a detail with a sound default (a column order, a file name for a new test, a missing build number). It goes into the ticket as `[assumed: <the default>]`, and the draft goes ahead.
- Never ask what a command or a file already answers (EFF-13); ask what only the owner knows: intent, priority, who is affected, what "done" looks like.

## 2. The stop message

When any question blocks, the run's last message is this, in the owner's language, and nothing is drafted or written before the answers:

```
<one or two lines: what you found, e.g. the named file does not exist and the flow lives in <path>, verified>

1. <question, one line, saying what it decides>
   a) <option grounded in the code or the request>
   b) <option> (Recommended: <one-line reason>)
   c) <option>
2. …

I will draft the ticket once you answer (e.g. "1b, 2a"). Nothing was written or published.
```

- At most 5 questions, numbered; each has 2 to 4 lettered options and exactly one marked Recommended.
- Options are concrete choices (the real steps, screens or roles the code has), never "other" alone; the owner can still answer in his own words.
- No acceptance criteria, scope or requirements in the message presented as decided; options are proposals.

## 3. After the answers

Each answer becomes a `## Decisions` line (`<decision> — by owner, <date>`). Do not ask a second round: what is still open goes into `## Open questions` as `[assumed: …]`, or `[blocking]` only if the owner chose to leave it open.
