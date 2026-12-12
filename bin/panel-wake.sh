#!/bin/bash
# 面板早晨唤醒：开屏 + 起 kiosk
export XDG_RUNTIME_DIR=/run/user/1000
export DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/1000/bus
export WAYLAND_DISPLAY=wayland-0
export DISPLAY=:0

/usr/bin/wlopm --on HDMI-A-2 >/dev/null 2>&1 || true
/usr/bin/vcgencmd display_power 1 >/dev/null 2>&1 || true
/usr/bin/systemctl --user reset-failed touchkio >/dev/null 2>&1 || true
/usr/bin/systemctl --user start touchkio >/dev/null 2>&1 || true
/usr/bin/logger -t panel-schedule "wake: display on, kiosk started"
