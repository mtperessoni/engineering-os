# Changelog of the `eos` plugin

Versions follow the rule in [README.md](README.md#versions-and-the-changelog). Each release names the two-arm eval it passed; the first has none, because it is not published.

## 0.1.0 (unreleased)

- First build from Core (plan 070 slice 6): 12 playbooks as skills (the owner-only `alert-resolution`, `housekeeping` and `cron` stay out), three agent types dispatched as `eos:<name>`, the runtime tools, the `team` rules and the two hooks (SessionStart rules, SessionEnd run-log digest). Not published: publishing needs the owner's separate yes.
- Installable in a repository (plan 091): `tools/install/` (`pack.mjs` builds the repository layout from the same plugin build, `install.mjs` installs and updates it, `session-start.mjs` is its SessionStart hook; `init --skills repo`). Tools that read a playbook file (`ledger.mjs new`, `brief.mjs`, `checks.mjs brief`) now find it in the plugin and repository layouts too (`tools/lib/skills.mjs`): before, `ledger.mjs new` looked for `playbooks/_shared/state.yaml`, which neither layout holds. `tools/cockpit/sources/legacy-steps.json` ships, which `run-log/log.mjs brief` reads. No skill text changed, so no two-arm eval was run for this entry.
- `start-work` no longer routes to the three excluded playbooks; the Vault sync and the term-list derive are no longer named in the plugin's copy of `shared/dod.md` and `product`'s registration step, and `tools/init/` (`eos init`) ships (plan 070 slice 7).
