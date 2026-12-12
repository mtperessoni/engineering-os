#!/usr/bin/env bash
set -eu
node "$(dirname "$0")/../../fixtures/sandbox/make.mjs" . alert-resolution
