#!/bin/sh
set -eu

PUID="${PUID:-1000}"
PGID="${PGID:-1000}"

case "$PUID" in
  ''|*[!0-9]*) echo "PUID 必须是数字，当前为: $PUID" >&2; exit 1 ;;
esac
case "$PGID" in
  ''|*[!0-9]*) echo "PGID 必须是数字，当前为: $PGID" >&2; exit 1 ;;
esac

if [ "$(id -u)" = "0" ]; then
  mkdir -p /data /strm /app/mounts
  chmod 666 /dev/fuse 2>/dev/null || true
  chown "$PUID:$PGID" /data /strm /app/mounts 2>/dev/null || true
  if [ "${CHOWN_RECURSIVE:-false}" = "true" ]; then
    chown -R "$PUID:$PGID" /data /strm 2>/dev/null || true
  fi
  exec su-exec "$PUID:$PGID" "$@"
fi

exec "$@"
