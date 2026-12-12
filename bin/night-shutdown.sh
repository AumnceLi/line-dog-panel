#!/bin/bash
# 夜间优雅关机：米家插座 00:00 断电前先让树莓派正常关机，避免文件系统/文件被写坏
LOG=/home/aumnce/shutdown.log

echo "$(date '+%F %T') 准备关机（插座 00:00 断电）" >> "$LOG"

export XDG_RUNTIME_DIR=/run/user/1000
export DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/1000/bus

# 先停 kiosk，减少退出时的写盘
systemctl --user stop touchkio >/dev/null 2>&1

# 同步缓存到磁盘
sync
sleep 3
sync

# 正常关机（不 reboot）
/sbin/shutdown -h now "nightly power-off before smart plug cut"
