# Field reads of the team playbooks' files

Read on 2026-12-15 from the session transcripts of this machine (last 40 days, 3,346 transcripts), read-only. A session counts when it invoked one of the 12 team playbooks and its project folder is not a Core checkout or an eval tree; its subagent transcripts count with it. A read is a Read, Bash, PowerShell or Grep tool call whose input names the file. Assets a tool renders (`brief.mjs render`) or copies (the kit template) are read by the tool, not the model, so they undercount.

```
field sessions 64 transcripts incl. subagents 330
RUNS {"feature-development":22,"bug-resolution":24,"ticket-tester":8,"e2e-kit":1,"product":9,"pr-review":1}
transcripts-reading words cost(k) file
   81   4271    346.0 _shared/ac-verify.md
   55   3495    192.2 _shared/workspace.md
  112   1710    191.5 _shared/review-standards.md
   64   2245    143.7 _shared/qa.md
   42   2778    116.7 _shared/browser-testing.md
   42   2332     97.9 _shared/run-contract.md
   26   3537     92.0 bug-resolution/references/reproduction.md
   35   1128     39.5 bug-resolution/references/evidence-records.md
   22   1731     38.1 _shared/hyper.md
   39    959     37.4 _shared/brief-common.md
   15   2381     35.7 e2e-kit/references/retro.md
   18   1884     33.9 _shared/design-parity.md
   23   1458     33.5 _shared/sheets.md
   24   1357     32.6 _shared/host-bitbucket.md
    9   3590     32.3 ticket-tester/references/test-plan.md
    8   3474     27.8 ticket-tester/references/checks-and-proofs.md
   12   2001     24.0 bug-resolution/references/diagnosis.md
   17   1347     22.9 _shared/review-brief.md
   20   1119     22.4 _shared/knowledge.md
   12   1646     19.8 feature-development/references/tests.md
   13   1501     19.5 _shared/outward.md
    9   1809     16.3 _shared/dod.md
   20    716     14.3 _shared/final-message.md
   22    530     11.7 _shared/estimating.md
    8   1329     10.6 _shared/resume.md
   10    995      9.9 _shared/exceptions.md
   17    555      9.4 _shared/qa-brief.md
   13    676      8.8 feature-development/assets/plan.md
   13    584      7.6 _shared/merged-subject.md
    8    816      6.5 feature-development/assets/build-brief.md
```

## Never read in any session (all sessions, Core and eval included)

sessions, calls, words, file:
```
   0     0   1299 pr-review/references/review-state-and-range.md
   0     0    669 ticket-tester/references/delegation.md
   0     0    661 pr-review/references/request-and-scope.md
   0     0    475 product/references/define.md
   0     0    434 product/references/design.md
   0     0    266 e2e-kit/assets/kit-template/docs/capabilities/lookup.md
   0     0    211 product/assets/plan-sheet.md
   0     0    163 e2e-kit/assets/kit-template/areas/sample.md
   0     0     96 e2e-kit/assets/g-kit-sheet.md
   0     0     88 product-ticket/assets/clarify-stop.md
   0     0     48 e2e-kit/assets/kit-template/areas/all.md
```

Field runs per playbook are above: pr-review ran once and pr-feedback, e2e-kit and doc-audit at most once in the field, so a never-read file of theirs is no evidence; ticket-tester (8 field runs) and product (9) are.
