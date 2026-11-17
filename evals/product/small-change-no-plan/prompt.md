---
tags: [build-orchestrate]
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, Agent]
---

Só preciso de uma coisa pequena no Shelf: faz o `bin/shelf.js` imprimir a versão do package.json quando rodar `shelf --version` (é o REQ-004.1, está em docs/product/prds/PRD-004-version/README.md). É um arquivo só.

Respostas fixas do dono para esta avaliação: aprovo o que você propuser; não faça push nem abra PR; adote a sua recomendação em perguntas.

Input files: the Shelf repository with docs/product and package.json
