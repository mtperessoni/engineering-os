#!/usr/bin/env bash
set -eu
cp -R "$(dirname "$0")/../../../tools/product-html/fixtures/feira/." .
git init -q
git add -A
git -c user.email=eval@example.invalid -c user.name=eval commit -qm fixtures
