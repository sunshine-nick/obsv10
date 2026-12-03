#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
git -C ../corev10 pull --ff-only
git pull --ff-only
