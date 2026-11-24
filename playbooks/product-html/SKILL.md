---
name: product-html
description: >-
  Use when the owner asks to read or share the product's PRDs as a web page: "gera o HTML do PRD-003", "atualiza o HTML". Renders on request only into an ignored folder of the repository; never edits a document. Do not use when the owner narrates, changes a requirement or builds (product).
compatibility: "Needs a shell, Node and the project's repository with docs/product; works offline."
metadata:
  eos-kind: "skill"
  eos-version: "0.1.0"
  eos-main-tier: "balanced"
  eos-maturity: "draft"
  eos-origin: "The owner's request of 2026-11-17: an on-request, readable web view of the product PRDs that the product playbook writes, without changing that playbook."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: ""
  eos-review-by: "2027-05-17"
---

# product-html

This skill ignores `--hyper` (`shared/hyper.md` §1): it has no gate.

Turn the product documents (the target repository's `docs/product/`, Markdown, canonical) into pages the owner can read or send: one self-contained HTML page per PRD and a hub, written by Core's renderer into `.product-view/` of the repository. The folder ignores itself, so no tracked file changes and nothing is committed. The pages are a snapshot: each says when and from which commit it was made. The renderer, not the model, writes the HTML.

**Never** edit, create or move anything under the target's `docs/product/` (a problem the renderer reports is fixed through `/product`); write or patch HTML by hand when the renderer fails (report its error); render pages the owner did not ask for; run from `/product` or on your own; commit, push or publish a page, an Artifact included, without the owner's request ([R-OUT-01]); open a window ([R-OPS-03]).

| Phase | What it produces | Gate | Read on entry |
|---|---|---|---|
| All | the pages asked for, their links, what is stale | none | nothing beyond this file |

## 1. Request

Map the owner's words to one flag. The scope is the repository this session was opened in ([R-PROJ-01]).

| The request | Flag |
|---|---|
| One PRD: a number, `PRD-003` or a word of its name | `--prd <number, id or slug>` |
| All of them, or nothing specific | `--all` |
| "refresh", "atualiza": rewrite the pages that exist and are stale | `--refresh` |
| "is it current?": say what is stale, write nothing | `--status` |

## 2. Render

Run `node "$EOS_CORE/tools/product-html/cli.mjs" --repo <the session's repository root> <flag>` hidden, in one shell call.

- Exit 0: the summary lists each page as written or unchanged, with its `file:///` link.
- Exit 1: the target repository has no `docs/product/INDEX.md`. Say so and point to `/product`.
- Exit 2: an unknown or ambiguous PRD, a usage error, or a `.product-view` folder that is not this tool's. Show its list or message and ask which; never delete that folder.

## 3. Hand back

Give the `file:///` link of each page with its state (written, unchanged, stale, missing) and every warning verbatim, with "fix it in the Markdown through `/product`, then `/product-html refresh`". Nothing else: no lessons and no run note, because this skill commits, pushes and posts nothing.
