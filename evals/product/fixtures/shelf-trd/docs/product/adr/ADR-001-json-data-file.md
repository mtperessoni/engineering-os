# ADR-001 The data store is one JSON file

> Load this when you question or depend on: how Shelf stores the reader's books.

status: accepted · date: 2026-11-16

## Context

Readers' data must outlive versions of Shelf, and the vision forbids dependencies and servers.

## Decision

Store all books in one JSON file, `shelf.json`, in the working directory or at `SHELF_FILE`.

## Options considered

| Option | Trade-off |
|---|---|
| JSON file | Human readable, no dependency, slower beyond tens of thousands of books |
| SQLite | Fast queries, needs a native dependency |

## Consequences

Any future format change needs a migration. Compliance is checked by `test/store.test.js`.
