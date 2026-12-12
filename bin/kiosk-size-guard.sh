#!/bin/bash
# 看门狗：kiosk 窗口没铺满屏幕（比如早上看到桌面+右上角一小块）就自动修
export XDG_RUNTIME_DIR=/run/user/1000
export DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/1000/bus
export WAYLAND_DISPLAY=wayland-0

LOG=/home/aumnce/kiosk-guard.log
CHECK="python3 /home/aumnce/bin/kiosk-size-check.py"

if $CHECK >/tmp/ksz.out 2>&1; then
  exit 0
fi
# CDP 不可用时不做判断，避免无限重启
grep -q "CDP unavailable" /tmp/ksz.out && exit 0

echo "$(date '+%F %T') 检测到异常: $(tail -2 /tmp/ksz.out | tr '\n' ' ')" >>"$LOG"

# 1) 先唤醒输出 + 锁定模式
wlopm --on HDMI-A-2 >/dev/null 2>&1 || true
wlr-randr --output HDMI-A-2 --mode 1024x600 >/dev/null 2>&1 || true
sleep 2

# 2) 干净重启
/home/aumnce/bin/kiosk-restart.sh >/dev/null 2>&1
sleep 14

# 3) 复查
if $CHECK >/tmp/ksz.out 2>&1; then
  echo "$(date '+%F %T') 已恢复: $(tail -1 /tmp/ksz.out)" >>"$LOG"
else
  echo "$(date '+%F %T') 仍未恢复，再试一次: $(tail -2 /tmp/ksz.out | tr '\n' ' ')" >>"$LOG"
  /home/aumnce/bin/kiosk-restart.sh >/dev/null 2>&1
fi
