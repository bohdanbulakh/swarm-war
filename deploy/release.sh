#!/usr/bin/env bash
# Puts a WebGL build live on the server. Runs on the server itself: from the
# deploy workflow (self-hosted runner) or from deploy/deploy-local.sh over ssh.
#   release.sh <build folder> <release id>
#   release.sh --rollback [release id]   (no id: the release before the current one)
# The build is copied to $STACK/releases/<id>, then releases/current is switched
# to it in one step, so visitors never see a half-copied build. The last
# $KEEP releases stay for rollbacks.
set -euo pipefail

STACK=${STACK:-/home/ubuntu/swarm-war}
KEEP=${KEEP:-5}
here=$(cd "$(dirname "$0")" && pwd)
releases=$STACK/releases

die() { echo "release: $*" >&2; exit 1; }

[ -f "$STACK/.env" ] || die "$STACK/.env is missing (template: deploy/.env.example)"
WEB_PORT=$(sed -n 's/^WEB_PORT=//p' "$STACK/.env"); WEB_PORT=${WEB_PORT:-3400}
compose=(docker compose -f "$STACK/compose.yml")

switch_to() {
  ln -sfn "$1" "$releases/.current.new"
  mv -Tf "$releases/.current.new" "$releases/current"
  echo "live: $1"
}

check() {
  curl -fsS -o /dev/null --retry 10 --retry-delay 2 --retry-all-errors "http://127.0.0.1:$WEB_PORT/"
  curl -fsS -o /dev/null "http://127.0.0.1:$WEB_PORT/healthz"
  echo "ok http://127.0.0.1:$WEB_PORT/"
}

if [ "${1:-}" = --rollback ]; then
  current=$(readlink "$releases/current" || true)
  target=${2:-$(ls -1 "$releases" | grep -vx -e current -e '.*\.tmp' | sort | { grep -B1 -x "$current" || true; } | head -n1)}
  [ -n "$target" ] && [ "$target" != "$current" ] && [ -d "$releases/$target" ] || die "no release to roll back to"
  switch_to "$target"
  check
  exit 0
fi

[ $# -eq 2 ] || die "usage: release.sh <build folder> <release id> | --rollback [id]"
src=$1 id=$2
[ -f "$src/index.html" ] || die "$src has no index.html: not a WebGL build"

install -d "$releases"
if [ "$here" != "$STACK" ]; then
  install -m 644 "$here/compose.yml" "$here/nginx.conf" "$STACK/"
  install -m 755 "$here/release.sh" "$STACK/"   # for rollbacks by hand: ~/swarm-war/release.sh --rollback
fi

rm -rf "$releases/$id.tmp" "$releases/$id"
cp -a "$src" "$releases/$id.tmp"
chmod -R a+rX "$releases/$id.tmp"
mv -T "$releases/$id.tmp" "$releases/$id"

first=0
[ -e "$releases/current" ] || first=1
switch_to "$id"

"${compose[@]}" pull --quiet
"${compose[@]}" up -d --wait --remove-orphans
# nginx.conf is a bind mount: compose does not notice when it changes
[ "$first" = 1 ] || "${compose[@]}" exec -T web sh -c 'nginx -t -q && nginx -s reload'
check

# Older releases go, newest kept (ids start with a timestamp, so they sort by age)
ls -1 "$releases" | grep -vx -e current -e '.*\.tmp' | sort | head -n -"$KEEP" | while read -r old; do
  [ "$old" = "$id" ] || rm -rf "${releases:?}/$old"
done
