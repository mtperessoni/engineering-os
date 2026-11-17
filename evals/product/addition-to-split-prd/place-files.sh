#!/usr/bin/env bash
set -eu
here="$(dirname "$0")/../fixtures"
cp -R "$here/shelf/." .
cp -R "$here/shelf-trd/." .
cp -R "$here/extras/split-prd/." .
