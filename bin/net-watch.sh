#!/bin/bash
# 网络看门狗：每分钟检查外网，只在"断开/恢复"时写一条日志
LOG=/home/aumnce/net-watch.log
STATE=/home/aumnce/.net-watch.state

if ping -c 1 -W 3 223.5.5.5 >/dev/null 2>&1; then
  now=up
else
  now=down
fi

prev=$(cat "$STATE" 2>/dev/null || echo "up")
if [ "$now" != "$prev" ]; then
  gw=$(ip route | awk '/default/ {print $3; exit}')
  echo "$(date '+%F %T') 外网 $now  (网关 $gw)" >>"$LOG"
  echo "$now" >"$STATE"
fi

# 只保留最近 500 条
n=$(wc -l <"$LOG" 2>/dev/null || echo 0)
if [ "$n" -gt 500 ]; then
  tail -n 500 "$LOG" >"$LOG.tmp" && mv "$LOG.tmp" "$LOG"
fi
