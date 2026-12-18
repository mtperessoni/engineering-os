# Plan sheet — <PLAN-NNN> for <TRD-NNN>

Answer by number; "ok" accepts a whole item. Nothing is dispatched until you reply.

1. **Foundation** (serial): the contract files and conventions it creates, and who reviews them.
2. **Waves** (derived from `depends_on` and `owns`)

| Wave | Tasks | REQ | Agent type per task |
|---|---|---|---|

3. **Coverage**: every `REQ` of the phase has a task: yes or the gaps; no `owns` overlap inside a wave: yes or the conflicts.
4. **Width and cost**: executors at once ([R-AGT-01]); the estimate in minutes, with the multi-agent cost warning of `references/orchestration.md` §1.
5. **Proof**: how each bar of SKILL.md Done when 3 is met at the integration HEAD; the design source for user-facing screens, or "no design source"; the e2e of the touched flows (`shared/delivery-contract.md` §2); the base compared only for a check that fails.
6. **Stops**: after the foundation and after each wave; the conditions of `references/orchestration.md` §4.
7. **Open questions** (numbered, each with a recommendation and the adopted default).

**Done when:** (2 to 4 checkable items: every `REQ` of the phase met with its proof at the integration HEAD; P-DESIGN met or "no design source" said; the related tests, lint and types failing nothing the base does not; the review of the combined diff with no Critical open and each High fixed or put to the owner.)
