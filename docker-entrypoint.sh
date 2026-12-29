#!/bin/sh
set -eu

DATA_DIR="${DATA_DIR:-/data}"
APP_USER="${APP_USER:-app}"

if [ "$(id -u)" = "0" ]; then
  if ! mkdir -p "$DATA_DIR" "$DATA_DIR/output" "$DATA_DIR/memory" "$DATA_DIR/easy-mcp"; then
    echo "entrypoint: WARNING: could not prepare DATA_DIR=$DATA_DIR for user $APP_USER" >&2
  elif [ -n "$(find "$DATA_DIR" ! -user "$APP_USER" -print -quit 2>/dev/null)" ]; then
    echo "entrypoint: fixing ownership of $DATA_DIR for $APP_USER" >&2
    chown -R "$APP_USER:$APP_USER" "$DATA_DIR" || echo "entrypoint: WARNING: chown failed for DATA_DIR=$DATA_DIR" >&2
  fi
  exec setpriv --reuid="$APP_USER" --regid="$APP_USER" --init-groups env HOME="/home/$APP_USER" "$0" "$@"
fi

probe="$DATA_DIR/.write-test.$$"
if ! mkdir -p "$DATA_DIR" 2>/dev/null || ! touch "$probe" 2>/dev/null; then
  echo "entrypoint: FATAL: DATA_DIR=$DATA_DIR is not writable by uid=$(id -u) gid=$(id -g)." >&2
  ls -ld "$DATA_DIR" >&2 2>/dev/null || echo "entrypoint: $DATA_DIR does not exist" >&2
  exit 1
fi
rm -f "$probe"

exec "$@"
