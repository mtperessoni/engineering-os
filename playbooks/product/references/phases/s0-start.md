# S0 Where the product is (steps 0 to 2)

Read when the run starts.

## S0 Where the product is

0. **Contract.** The gates and the outward-action rule are `shared/gates.md`'s (contract §5, read on entry). This playbook keeps no run folder: the product's state is its documents, and the contract's run state does not apply. The Vault holds the project's registration and, at Finish, the run note; no product document is ever written there.
1. **Project.** Work only in the repository the session was opened in ([R-PROJ-01]). Run `node "$EOS_CORE/tools/which-lite.mjs" --cwd <the session's folder> --locate`.
    - **It prints a project** (exit 0): go on.
    - **Exit 2** (two projects, or a disagreement): stop and tell the owner; never pick one.
    - **Exit 1, `inbox/unregistered`**: this is a new project. Ask the owner, in one short numbered message with a recommendation, to register it: the id (the name the owner gave the product, else the repository's folder name, in lower-case letters, digits and dashes, at most 16 characters), the display name, the account context from `~/.claude/account-map.json` (`none` only for a fictional repository), and the `project.yaml` you would write: `id`, `name`, `account`, `repos: { main: { paths: ["<the absolute path>"] } }` plus its `remote` when git has one, `sensitivity: internal`, `confidential_terms: []`, `remote: local-only`, `related: []`, `egress: [model]`, `bindings: {}`. `sensitivity`, `confidential_terms`, `remote` and `egress` change only with the owner's yes ([R-SAFE-01]). On the yes, write `<Vault>/projects/<id>/project.yaml` (the Vault is the `vault:` line of the resolver), run `node "$EOS_CORE/tools/terms-derive.mjs"`, then the resolver again: it must print the id. Anything else stops here.
2. **Where the product is, and what the owner said.** Read the target repository's `docs/product/INDEX.md` by its `title:` and `topics:` lines, open at most three entries, and take the stage from `references/product-docs.md` §6 (statuses only). Say in one line where the product is and what comes next. Then take the owner's message as one of these, every turn:

    | The owner… | Stage | Touches |
    |---|---|---|
    | narrates a new product, or more of a context still being defined | P1 | notes, vision, PRDs |
    | narrates something for a built context (a feature, a rule) | P1, the addition path | `REQ` rows only |
    | changes or questions a requirement | P1 | that `REQ` row and the decision log |
    | asks how to build it, or decides a technical question | P2 | TRDs, ADRs |
    | asks to build | P3 | only when the TRD is `approved` by the owner's word on its content; otherwise P2 first, then stop for that approval, and say why |
    | asks "e agora?" or nothing specific | the stage §6 gives | none |

    A request that names a later stage than the documents allow is not obeyed blindly: say what is missing and run the stage that is ready. Enter that stage's phase file and read nothing from the other stages.
