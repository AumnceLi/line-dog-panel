#!/bin/bash
# 面板夜间休眠：关屏 + 停掉 kiosk（省电、降温）
export XDG_RUNTIME_DIR=/run/user/1000
export DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/1000/bus
export WAYLAND_DISPLAY=wayland-0
export DISPLAY=:0

/usr/bin/wlopm --off HDMI-A-2 >/dev/null 2>&1 || true
/usr/bin/vcgencmd display_power 0 >/dev/null 2>&1 || true
/usr/bin/systemctl --user stop touchkio >/dev/null 2>&1 || true
sleep 1
/usr/bin/pkill -9 -f "/usr/lib/touchkio/touchkio" >/dev/null 2>&1 || true
/usr/bin/logger -t panel-schedule "sleep: display off, kiosk stopped"
