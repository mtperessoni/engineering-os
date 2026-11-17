#!/usr/bin/env bash
set -eu
here="$(dirname "$0")/../fixtures"
cp -R "$here/shelf/." .
cp -R "$here/extras/tiny-prd/." .
cp -R "$(dirname "$0")/../fixtures/shelf-trd/." .
git init -q
git add -A
git -c user.email=eval@example.invalid -c user.name=eval commit -qm "fixtures"
