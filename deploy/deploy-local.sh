#!/usr/bin/env bash
# Deploys from this machine, without GitHub Actions: builds WebGL locally
# (deploy/build-webgl.sh), sends the build and the stack's files to the server
# over ssh and runs release.sh there.
#   deploy/deploy-local.sh [--no-build]
# DEPLOY_SSH is the command that opens a shell on the server (default: oci-connect).
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
ssh_cmd=${DEPLOY_SSH:-oci-connect}
build=Build/WebGL

[ "${1:-}" = --no-build ] || "$root/deploy/build-webgl.sh" "$build"
[ -f "$root/$build/index.html" ] || { echo "no build in $build" >&2; exit 1; }

sha=$(git -C "$root" rev-parse --short=7 HEAD)
git -C "$root" diff --quiet HEAD -- Assets Packages ProjectSettings || sha=$sha-dirty
id=$(date -u +%Y%m%d-%H%M%S)-$sha
tmp=/tmp/swarm-war-upload-$id

tar -C "$root" -czf - deploy/compose.yml deploy/nginx.conf deploy/release.sh \
  --transform "s|^$build|build|" "$build" |
  $ssh_cmd "set -e; mkdir -p $tmp; tar -xzf - -C $tmp; trap 'rm -rf $tmp' EXIT; bash $tmp/deploy/release.sh $tmp/build $id"
