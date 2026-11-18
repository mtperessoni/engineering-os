#!/usr/bin/env bash
# Usage: place-files.sh <target-dir>
# Builds the fixture repository in <target-dir>: commit "base", then commit
# "feat(projects): cursor pagination for GET /projects (API-120)" on top.
# Prints the base SHA on the last line.
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
target="${1:?usage: place-files.sh <target-dir>}"
mkdir -p "$target"
target="$(cd "$target" && pwd)"
msg="$(mktemp)"
trap 'rm -f "$msg"' EXIT

g() {
  git -C "$target" -c user.name=eval -c user.email=eval@example.invalid \
    -c commit.gpgsign=false -c core.autocrlf=false "$@"
}

cp -R "$here/fixture/base/." "$target/"
g init -q
g add -A
printf 'base\n' > "$msg"
g commit -q -F "$msg"
base_sha="$(g rev-parse HEAD)"

cp -R "$here/fixture/change/." "$target/"
g add -A
printf 'feat(projects): cursor pagination for GET /projects (API-120)\n' > "$msg"
g commit -q -F "$msg"

echo "$base_sha"
