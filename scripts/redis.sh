#!/bin/bash
# CommonGround's own Redis on port 6390. Nothing in it needs to survive a restart.
cd "$(dirname "$0")/.."
case "${1:-}" in
  start) .local/bin/redis-server --port 6390 --bind 127.0.0.1 --save "" --appendonly no --dir "$PWD/.local" --daemonize yes --logfile redis.log ;;
  stop)  .local/bin/redis-cli -p 6390 shutdown nosave ;;
  *) echo "usage: $0 start|stop"; exit 1 ;;
esac
