#!/bin/bash
# 每 5 分钟记录小狗表情播放到的位置
LOG=/home/aumnce/dog_position.log
echo "$(date '+%F %T') $(curl -s -m 5 http://127.0.0.1:8090/api/dog)" >>"$LOG"

# 只保留最近 2000 行
lines=$(wc -l <"$LOG")
if [ "$lines" -gt 2000 ]; then
  tail -n 2000 "$LOG" >"$LOG.tmp" && mv "$LOG.tmp" "$LOG"
fi
