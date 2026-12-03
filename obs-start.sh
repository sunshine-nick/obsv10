#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
echo "Updating CORE V10..."
git -C ../corev10 pull --ff-only
echo "Updating OBS V10..."
git pull --ff-only
xdg-open "$PWD/index.html"
