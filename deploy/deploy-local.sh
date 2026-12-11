#!/usr/bin/env bash
# Deploys from this machine, without GitHub Actions: builds WebGL locally
# (deploy/build-webgl.sh) and the site (web/, Vite), sends both, the game server's sources
# and the stack's files to the server over ssh and runs release.sh there.
#   deploy/deploy-local.sh [--no-build]
# DEPLOY_SSH is the command that opens a shell on the server (default: oci-connect).
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
ssh_cmd=${DEPLOY_SSH:-oci-connect}
build=Build/WebGL

[ "${1:-}" = --no-build ] || "$root/deploy/build-webgl.sh" "$build"
[ -f "$root/$build/index.html" ] || { echo "no build in $build" >&2; exit 1; }
npm --prefix "$root/web" ci --no-audit --no-fund
npm --prefix "$root/web" run build

sha=$(git -C "$root" rev-parse --short=7 HEAD)
git -C "$root" diff --quiet HEAD -- Assets Packages ProjectSettings web server deploy || sha=$sha-dirty
id=$(date -u +%Y%m%d-%H%M%S)-$sha
tmp=/tmp/swarm-war-upload-$id

# What release.sh needs: the stack's files, the site, the game server's sources and the game data it reads
tar -C "$root" -czf - --exclude=node_modules --exclude=server/dist --exclude='*.meta' \
  deploy/compose.yml deploy/nginx.conf deploy/release.sh web/dist server Assets/Resources/balance.json Assets/Resources/PvP \
  --transform "s|^$build|build|" "$build" |
  $ssh_cmd "set -e; mkdir -p $tmp; tar -xzf - -C $tmp; trap 'rm -rf $tmp' EXIT; bash $tmp/deploy/release.sh $tmp/build $id"
