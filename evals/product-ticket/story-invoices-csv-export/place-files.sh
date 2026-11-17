#!/usr/bin/env bash
set -eu
here="$(dirname "$0")/../fixtures"
cp -R "$here/billing-app/." .
git init -q -b main
git config core.autocrlf false
git add -A
GIT_AUTHOR_DATE=2026-11-01T12:00:00Z GIT_COMMITTER_DATE=2026-11-01T12:00:00Z \
  git -c user.email=eval@example.invalid -c user.name=eval commit -qm "billing-app 0.4.0"
