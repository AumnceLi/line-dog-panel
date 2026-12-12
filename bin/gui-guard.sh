#!/bin/bash
# 防止树莓派控制中心（rpcc）等桌面窗口盖住面板
export XDG_RUNTIME_DIR=/run/user/1000
export WAYLAND_DISPLAY=wayland-0

changed=0
for app in rpcc; do
  if pgrep -x "$app" >/dev/null 2>&1; then
    pkill -x "$app" 2>/dev/null && echo "$(date '+%F %T') killed $app" >> /home/aumnce/gui-guard.log
    changed=1
  fi
done

# 也顺手把桌面任务栏藏掉（它会在屏幕边缘露一条）
if pgrep -x wf-panel-pi >/dev/null 2>&1; then
  pkill -x wf-panel-pi 2>/dev/null && echo "$(date '+%F %T') killed wf-panel-pi" >> /home/aumnce/gui-guard.log
  changed=1
fi

exit 0
