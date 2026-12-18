#!/bin/zsh
set -eu
cd "${0:A:h}"
source scripts/runtime.zsh
exec "$runtime" dots.mjs --doctor
