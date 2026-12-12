#!/bin/bash
# 备份 /config/www 里的自写卡片，并生成校验清单
# 断电曾经把 weather-bg.js 写坏（4096 字节后全是乱码），有备份就能直接还原
SRC=/home/aumnce/ha/config/www
DST=/home/aumnce/backups
LOG=/home/aumnce/www-backup.log
mkdir -p "$DST"

STAMP=$(date '+%Y%m%d')
TGZ="$DST/www-$STAMP.tar.gz"

# 只备份我写的卡片和语料，不碰 HACS 的大文件
FILES="weather-bg.js pomodoro.js daily-dog.js local-weather.js next-events.js pi-live.js pi-net.js event-list.js cartoon-calendar.js flip-countdown.js sun-arc.js hitokoto"
tar -czf "$TGZ" -C "$SRC" $FILES 2>/dev/null

# 校验清单
( cd "$SRC" && md5sum $FILES 2>/dev/null ) > "$DST/www-$STAMP.md5"

echo "$(date '+%F %T') 备份完成 $(basename "$TGZ") $(du -h "$TGZ" | cut -f1)" >> "$LOG"

# 只留最近 7 份
ls -1t "$DST"/www-*.tar.gz 2>/dev/null | tail -n +8 | xargs -r rm -f
ls -1t "$DST"/www-*.md5 2>/dev/null | tail -n +8 | xargs -r rm -f
tail -n 100 "$LOG" > "$LOG.tmp" 2>/dev/null && mv "$LOG.tmp" "$LOG"
