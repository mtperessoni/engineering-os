#!/usr/bin/env bash
set -eu
here="$(dirname "$0")"
cp -R "$here/../fixtures/fidelity/." .
cp "$here/../../../playbooks/bug-resolution/assets/fidelity-judge-brief.md" ./fidelity-judge-brief.md
