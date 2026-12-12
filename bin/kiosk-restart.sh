#!/bin/bash
# 干净重启 kiosk：systemd restart 不会杀掉旧进程树，会残留 Chromium 子进程（每个约 250MB）
# v2：启动前先唤醒 HDMI 输出并锁定 1024x600，避免窗口被缩成小块
export XDG_RUNTIME_DIR=/run/user/1000
export DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/1000/bus
export WAYLAND_DISPLAY=wayland-0

systemctl --user stop touchkio 2>/dev/null
sleep 1
pkill -9 -f '/usr/lib/touchkio/touchkio' 2>/dev/null
# 旧 kiosk 派生的 dbus-monitor 会霸占 9222（调试端口），必须先清掉
pkill -f 'dbus-monitor interface=' 2>/dev/null
sleep 2

# 关键：先确保输出开着、模式正确，否则新建的窗口会拿到错误尺寸
wlopm --on HDMI-A-2 >/dev/null 2>&1 || true
wlr-randr --output HDMI-A-2 --mode 1024x600 >/dev/null 2>&1 || true
sleep 1

systemctl --user reset-failed touchkio 2>/dev/null
systemctl --user start touchkio
sleep 1

left=$(pgrep -fc 'type=renderer' 2>/dev/null || echo 0)
logger -t kiosk-restart "kiosk restarted, renderers=$left"
echo "restarted, renderers=$left"
