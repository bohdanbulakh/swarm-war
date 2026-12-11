#!/usr/bin/env bash
# Puts a release live on the server. Runs on the server itself: from the deploy workflow (self-hosted runner)
# or from deploy/deploy-local.sh over ssh, in a checkout that has deploy/, web/, server/ and Assets/Resources/.
#   release.sh <WebGL build folder> <release id>
#   release.sh --rollback [release id]   (no id: the release before the current one)
# A release is the site (web/) with the WebGL build in game/, copied to $STACK/releases/<id>; releases/current
# is then switched to it in one step, so visitors never see a half-copied site. The game server's image is built
# here (natively for arm64) as swarm-war-api:<id> and tagged swarm-war-api:current. The last $KEEP releases and
# their images stay for rollbacks. A rollback does not undo database migrations: they only ever add to the schema.
set -euo pipefail

STACK=${STACK:-/home/ubuntu/swarm-war}
KEEP=${KEEP:-5}
here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/.." && pwd)
releases=$STACK/releases
api=swarm-war-api

die() { echo "release: $*" >&2; exit 1; }

[ -f "$STACK/.env" ] || die "$STACK/.env is missing (template: deploy/.env.example)"
WEB_PORT=$(sed -n 's/^WEB_PORT=//p' "$STACK/.env"); WEB_PORT=${WEB_PORT:-3400}
compose=(docker compose -f "$STACK/compose.yml")

# Secrets nobody has to type: made once, on the first deploy that needs them
ensure_secret() {
  grep -q "^$1=." "$STACK/.env" && return
  sed -i "/^$1=/d" "$STACK/.env"
  echo "$1=$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')" >> "$STACK/.env"
  chmod 600 "$STACK/.env"
  echo "release: generated $1 in $STACK/.env"
}

switch_to() {
  ln -sfn "$1" "$releases/.current.new"
  mv -Tf "$releases/.current.new" "$releases/current"
  if docker image inspect "$api:$1" >/dev/null 2>&1; then docker tag "$api:$1" "$api:current"; fi
  echo "live: $1"
}

start() {
  "${compose[@]}" pull --quiet web db
  "${compose[@]}" up -d --wait --remove-orphans
  # nginx.conf is a bind mount: compose does not notice when it changes
  "${compose[@]}" exec -T web sh -c 'nginx -t -q && nginx -s reload'
}

check() {
  curl -fsS -o /dev/null --retry 10 --retry-delay 2 --retry-all-errors "http://127.0.0.1:$WEB_PORT/"
  curl -fsS -o /dev/null "http://127.0.0.1:$WEB_PORT/healthz"
  curl -fsS -o /dev/null "http://127.0.0.1:$WEB_PORT/game/"
  curl -fsS -o /dev/null --retry 10 --retry-delay 2 --retry-all-errors "http://127.0.0.1:$WEB_PORT/api/health"
  echo "ok http://127.0.0.1:$WEB_PORT/"
}

if [ "${1:-}" = --rollback ]; then
  current=$(readlink "$releases/current" || true)
  target=${2:-$(ls -1 "$releases" | grep -vx -e current -e '.*\.tmp' | sort | { grep -B1 -x "$current" || true; } | head -n1)}
  [ -n "$target" ] && [ "$target" != "$current" ] && [ -d "$releases/$target" ] || die "no release to roll back to"
  switch_to "$target"
  start
  check
  exit 0
fi

[ $# -eq 2 ] || die "usage: release.sh <WebGL build folder> <release id> | --rollback [id]"
src=$1 id=$2
[ -f "$src/index.html" ] || die "$src has no index.html: not a WebGL build"
for part in web/index.html server/Dockerfile Assets/Resources/balance.json; do
  [ -e "$repo/$part" ] || die "$repo/$part is missing: run from a checkout with deploy, web, server and Assets/Resources"
done

ensure_secret POSTGRES_PASSWORD
ensure_secret JWT_SECRET

install -d "$releases"
if [ "$here" != "$STACK" ]; then
  # Written over the old files, not replaced: nginx.conf is bind-mounted into the running container as a single
  # file, and a replaced file (a new inode) would stay invisible to it
  for file in compose.yml nginx.conf; do cat "$here/$file" > "$STACK/$file"; done
  install -m 755 "$here/release.sh" "$STACK/"   # for rollbacks by hand: ~/swarm-war/release.sh --rollback
fi

# The game server's image, from only what it needs (not the whole Unity project)
context=$(mktemp -d)
trap 'rm -rf "$context"' EXIT
install -d "$context/server" "$context/resources/PvP"
cp -a "$repo/server/Dockerfile" "$repo/server/package.json" "$repo/server/package-lock.json" \
  "$repo/server/tsconfig.json" "$repo/server/tsconfig.build.json" "$repo/server/src" "$repo/server/drizzle" "$context/server/"
cp "$repo/Assets/Resources/balance.json" "$context/resources/"
cp "$repo"/Assets/Resources/PvP/*.json "$context/resources/PvP/"
docker build --quiet --tag "$api:$id" --file "$context/server/Dockerfile" "$context" >/dev/null
echo "built $api:$id"

rm -rf "$releases/$id.tmp" "$releases/$id"
cp -a "$repo/web" "$releases/$id.tmp"
cp -a "$src" "$releases/$id.tmp/game"
# A new address for the stylesheet and script in every release: the browser (and Cloudflare, which overrides
# no-cache with its own browser TTL) would otherwise keep the old ones for hours
sed -i -e "s|href=\"style.css\"|href=\"style.css?v=$id\"|" -e "s|src=\"app.js\"|src=\"app.js?v=$id\"|" "$releases/$id.tmp/index.html"
grep -q "style.css?v=$id" "$releases/$id.tmp/index.html" && grep -q "app.js?v=$id" "$releases/$id.tmp/index.html" ||
  { echo "index.html: stylesheet or script tag not found" >&2; exit 1; }
chmod -R a+rX "$releases/$id.tmp"
mv -T "$releases/$id.tmp" "$releases/$id"

switch_to "$id"
start
check

# Older releases and their images go, newest kept (ids start with a timestamp, so they sort by age)
ls -1 "$releases" | grep -vx -e current -e '.*\.tmp' | sort | head -n -"$KEEP" | while read -r old; do
  [ "$old" = "$id" ] && continue
  rm -rf "${releases:?}/$old"
  docker image rm "$api:$old" >/dev/null 2>&1 || true
done
