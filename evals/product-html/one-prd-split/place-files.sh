#!/usr/bin/env bash
set -eu
here="$(dirname "$0")/../../product/fixtures"
cp -R "$here/shelf/." .
cp -R "$here/extras/split-prd/." .
git init -q
git add -A
git -c user.email=eval@example.invalid -c user.name=eval commit -qm fixtures
