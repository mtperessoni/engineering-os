# Plan sheet — <PLAN-NNN> for <TRD-NNN>

Answer by number; "ok" accepts a whole item. Nothing is dispatched until you reply.

1. **Foundation** (serial): the contract files and conventions it creates, and who reviews them.
2. **Waves** (derived from `depends_on` and `owns`)

| Wave | Tasks | REQ | Model per task |
|---|---|---|---|

3. **Coverage**: every `REQ` of the phase has a task: yes or the gaps; no `owns` overlap inside a wave: yes or the conflicts.
4. **Width and cost**: executors at once (at most 3); estimate in minutes; multi-agent runs cost about 12 to 15 times an ordinary session's tokens (vendor-reported).
5. **Stops**: after the foundation and after each wave; at 1.5 times the estimate ([R-DEL-02]); on a contract change.
6. **Open questions** (numbered, each with a recommendation and the adopted default).

**Done when:** (2 to 4 checkable items: the `REQ` of the phase met with evidence, the acceptance commands passing at the integration HEAD, one clean review per wave.)
