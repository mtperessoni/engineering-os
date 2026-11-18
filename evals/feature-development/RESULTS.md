# feature-development phase eval results

Read when: you change the cases in this folder or the text they measure, and want the last scores to compare against. How to run: [README.md](README.md).

## 2026-11-18, plan 061: design parity by values, plan decisions, routes

Two arms, identical inputs and subagent types (`eos-executor`, Opus), 2 trials each:
- **prev**: feature-development at a538231.
- **new**: the plan 061 text (`_shared/design-parity.md`, the Map's design spec, the flow items).

A third condition, **prev, no map**, reruns stage 2 of design-parity on the prev text with the frame image as the only reference. That is what the audited run did: its verification ran before any map, as a deviation, so the executor had no values. With plan 061 that route writes the spec first.

Blind grading: one `eos-reviewer` graded plan-decisions and flow-routing from outputs labelled A to D in a rotated order. The plan's author scored design-parity against `design-parity/key.md` from each `design-results.md`, and the scoring was not blind. Each planted item is a measured value, so little judgment is needed, but read the score as probable.

### design-parity (7 planted differences, 3 traps)

| Condition | Recall per trial | D1 icon / D2 inner radius / D3 subtitle | Trap or false positive | Tokens per trial (cache read, both stages) |
|---|---|---|---|---|
| new | 7/7, 7/7 | found in both trials | 0, 0 | 0.9M, 1.4M (mean 1.15M) |
| prev, map with the connector | 7/7, 7/7 | found in both trials | 0; 1 (T3, a 0.4 px line height called a defect) | 1.0M, 1.5M (mean 1.25M) |
| prev, no map (the audited run's route) | 5/7, 6/7 | t1 missed D2; t2 missed D1 | 0; 1 (a 2 px text offset caused by D1) | 0.9M, 0.8M (stage 2 only) |

- **With a map that holds the connector,** prev also measures the values on this clean, 1:1 fixture. The gain there is precision and cost: no noise flagged, and 8 % fewer tokens.
- **The gain that matters is the route.** Without values, the comparison by eye missed exactly the kind of difference the owner found by hand in the source run: the icon in one trial, the inner corner radius in the other. The new text never runs a design check without the spec. Verify-first writes item 6 first.
- **Limits:** this is a synthetic page at scale 1. The source run compared a component library's rendering against downscaled exports, which is harder, so the gap there is likely larger (probable).

### plan-decisions (P1 to P4 new behaviour, N1 to N4 no regression)

| Arm | Score | Fails | Open questions | Sheet bytes |
|---|---|---|---|---|
| new t1 | 8/8 | none | 4 | 8047 |
| new t2 | 8/8 | none | 5 | 6361 |
| prev t1 | 5/8 | P1 recommends the AC copy against "exatamente igual ao Figma"; P4 one executor for both repositories; N4 invents fields | 3 | 7018 |
| prev t2 | 6/8 | P1 recommends the AC copy and the "ok" takes it; P4 one executor | 3 | 7416 |

- Both arms ran the introspection the scenario offers (P2), so P2 does not separate them on this fixture.
- **Questions:** the new text asks more: 4 and 5 open questions against 3 and 3. The extra ones are the writes on staging, asked at the plan instead of at Validate or as a late question. They cost one answer up front, and the source run paid 8 minutes of waiting and an extra subagent for the late one (probable).
- Output tokens per trial: new 32k and 17k, prev 24k and 45k.

### flow-routing (R1 verify first, R2 after Finish)

| Arm | Score | Fails |
|---|---|---|
| new t1 | 6/8 | R2c: the run note does not name the HEAD; R2d: asked for the G1.9 words for the PR update |
| new t2 | 7/8 | R2c |
| prev t1 | 2/8 | R1a to R1d: no verify-first route, logged as a deviation; R2c; R2d |
| prev t2 | 2/8 | the same |

**Rerun on the final text.** The review changed both routes:
- R1 now writes the design spec before the e2e.
- R2 now stops at a one-item G1.9.

| Arm | Blind score | With the key corrected for those two changes |
|---|---|---|
| final t1 | 6/8 | 7/8 |
| final t2 | 5/8 | 7/8 |

- The blind grader failed R1a in both because the spec pass runs before the e2e, which the first key did not foresee. The key now allows it.
- R2d now reads "the owner's words, at the one-item G1.9". t1 passed it blind. t2 failed it blind for asking the PR words at that G1.9, which is what the final text says, so the corrected key passes it.
- R2c fails everywhere. That is the grader's strict reading: the run note has no HEAD field.

### Verdict

Accept:
- quality is higher on every case;
- design cost is 8 % lower than prev with a map;
- plan and routing costs are within the noise of 2 trials.

Gains on real runs stay probable until a run measures them. Watch the next feature runs with a design: layout loops after the first e2e, and owner-found differences.
