---
name: product-html
description: >-
  Use when the owner asks to read or share the PRDs as a page, or whether it is current: "gera o HTML do PRD-003"; yields stamped web pages or a stale list. Do not use when it is narrating, changing a requirement or building; use product.
compatibility: "Needs a shell, Node and the project's repository with docs/product; works offline."
metadata:
  eos-kind: "skill"
  eos-version: "0.2.0"
  eos-main-tier: "balanced"
  eos-maturity: "draft"
  eos-origin: "Owner request 2026-11-17; plans 078, 085."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: ""
  eos-review-by: "2027-05-17"
---

# product-html

**Goal.** The pages the owner asked for exist in the repository's `.product-view/`, rendered by Core's renderer from the target repository's `docs/product/` (Markdown, canonical), each saying when and from which commit it was made, because the owner wants a page to read or send without a docs tool, with no risk to the documents the product playbook owns.

## Done when

- The renderer exited 0 and its summary lists each page asked for as written or unchanged, with its `file:///` link; under `--status` it lists the stale pages and writes nothing (`tools/product-html/cli.mjs`).
- The hand-back gives each link with its state (written, unchanged, stale, missing, orphan, removed) and every warning the renderer printed, verbatim, each with "fix it in the Markdown through `/product`, then `/product-html refresh`".

## Hard limits

- Nothing under the target's `docs/product/` changes, because those documents carry the product playbook's state; a problem the renderer reports is fixed there through `/product`. Held by the renderer, which writes only `.product-view/`; prose only for an edit by hand.
- No HTML is written or patched by hand, because a hand-made page has no stamp and drifts from its source. Prose only.
- Pages are rendered only when the owner asks. Held by the install, which gives a draft skill `disable-model-invocation: true` (`tools/install-skill.mjs`).
- Rendering changes no tracked file, because the folder carries its own ignore file; a page leaves the machine only under [R-OUT-01].

## Gotchas

- A page is a snapshot: it goes stale when the target's `docs/product/` changes after it; `--status` names the stale pages; `--refresh` rewrites those and the hub, and removes a page whose PRD is gone. (plan 053)
- A `.product-view` folder the renderer refuses is someone's own folder, so it is never deleted to make room. (plan 078)

## Stops

- The request is the go-ahead, and nothing outward follows, so there is no ship stop; it ignores `--hyper` (`shared/hyper.md` §1). No run note: this skill commits, pushes and posts nothing.
- Ask at once when the renderer cannot tell which PRD is meant (exit 2 prints the list) or refuses the folder. On exit 1 (the target has no `docs/product/INDEX.md`), say so and point to `/product`.

## Render

`node "$EOS_CORE/tools/product-html/cli.mjs" --repo <the session's repository root> <flag>`, with the flag the request maps to:

| The request | Flag |
|---|---|
| One PRD: a number, `PRD-003` or a word of its name | `--prd <number, id or slug>` |
| All of them, or nothing specific | `--all` |
| "refresh", "atualiza": rewrite the pages that exist and are stale | `--refresh` |
| "is it current?": say what is stale, write nothing | `--status` |

## Know-how

- The renderer holds the parsing and the page format; nothing else is read for a render.

## Example

"atualiza o HTML" after a PRD changed maps to `--refresh`, not `--all`: only the stale pages are rewritten, and the others stay unchanged with their stamps. A warning such as a broken `REQ` link is handed back verbatim with its fix through `/product`; patching the page so the warning disappears is the mistake.

[R-OUT-01]: ../../rules/core.md
