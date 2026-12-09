# Ticket comment template (step 21)

Rendered to `ship/ticket-comment.md`, at most 15 lines, in English ([R-LANG-01]), in the tracker's own formatting (for example bold section names and lists, or Markdown headings where the tracker renders them). Offered as `shared/outward.md` §2 says. Every claim is worded by its label: "probable" claims say "likely" or name the open check. Links to the PR, never bare branch names. No exploit detail (`SKILL.md` Hard limits, the security defect; go-ahead item 6).

```
**Reproduced** — {where and how, one line: screen or endpoint, width or role, environment} ({label})
**Cause** — {the cause in one or two plain sentences, no file paths unless the reader needs them} ({label})
**Fix** — {what changed, one line} in [PR #{n}]({pr url})
**Tests**
- {the regression test: fails without the fix, passes with it}
- {the e2e or manual checks that ran, with widths, roles or environments}
**To check after deploy**
- {each AC row still `probable: manual check pending`, with the data to use}
- {what was not run on our side, said plainly}
```
