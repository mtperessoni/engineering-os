#!/usr/bin/env bash
set -eu
here="$(dirname "$0")/../../product/fixtures"
cp -R "$here/shelf/." .
cp -R "$here/extras/split-prd/." .
git init -q
git add -A
git -c user.email=eval@example.invalid -c user.name=eval commit -qm fixtures
node "${EOS_CORE:-C:/Projects/engineering-os}/tools/product-html/cli.mjs" --repo . --all >/dev/null
sed -i '10s/ shall exit with code 1/ shall immediately exit with code 1/' docs/product/prds/PRD-005-lending/01-lend.md
git add -A
git -c user.email=eval@example.invalid -c user.name=eval commit -qm "edit a rule"
