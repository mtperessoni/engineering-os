# Vision — Shelf

> Load this when you need why the product exists, who it is for, or what it never is.

status: approved · owner: owner · reviewed: 2026-11-16

## Problem and users

Heavy readers lose track of which books they own and which they are reading. Shelf is a command-line tool for one reader on one machine.

## Principles

1. Local first: the reader's data is a plain file on their machine.
2. No dependencies beyond the runtime.
3. Every command works in one line.

## Product non-goals

No accounts, no sync between devices, no recommendations: they need a server, and Shelf never has one.

## PRD map

| PRD | Context | First release phase | Status |
|---|---|---|---|
| PRD-001 | Catalog of books | skeleton | approved |
| PRD-002 | Reading progress | skeleton | approved |
