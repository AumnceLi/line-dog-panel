#!/bin/bash
# 内存守护：可用内存过低时干净重启 kiosk
export XDG_RUNTIME_DIR=/run/user/1000
export DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/1000/bus
avail=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)

# 渲染进程泄漏检测：超过 12 个就重启
rend=$(pgrep -fc 'type=renderer' 2>/dev/null || echo 0)

if [ "$avail" -lt 260 ] || [ "$rend" -gt 12 ]; then
  /home/aumnce/bin/kiosk-restart.sh
  logger -t mem-guard "restart (avail=${avail}MB renderers=${rend})"
  echo "restarted avail=$avail renderers=$rend"
  exit 0
fi
echo "ok avail=$avail renderers=$rend"
