#!/bin/bash
# 每天检查自写卡片有没有被写坏（对比 md5 清单），坏了就记日志并在下次备份前报警
SRC=/home/aumnce/ha/config/www
DST=/home/aumnce/backups
LOG=/home/aumnce/www-health.log

LATEST_MD5=$(ls -1t "$DST"/www-*.md5 2>/dev/null | head -1)
[ -z "$LATEST_MD5" ] && exit 0

bad=0
while read -r hash name; do
  [ -z "$name" ] && continue
  case "$name" in
    hitokoto*) target="$SRC/$name" ;;
    *) target="$SRC/$name" ;;
  esac
  if [ -f "$target" ]; then
    cur=$(md5sum "$target" | cut -d' ' -f1)
    if [ "$cur" != "$hash" ]; then
      echo "$(date '+%F %T') 文件异常: $name （当前 $cur / 备份 $hash）" >> "$LOG"
      bad=1
    fi
  fi
done < "$LATEST_MD5"

# 顺带检查 JS 是否还能被解析（node 没装，用 python 粗查是否有二进制垃圾）
for f in "$SRC"/*.js; do
  if LC_ALL=C grep -qP '[\x00-\x08\x0e-\x1f]' "$f" 2>/dev/null; then
    echo "$(date '+%F %T') 文件含二进制垃圾: $(basename "$f")" >> "$LOG"
    bad=1
  fi
done

if [ "$bad" -eq 0 ]; then
  echo "$(date '+%F %T') 检查通过" >> "$LOG"
fi
tail -n 200 "$LOG" > "$LOG.tmp" 2>/dev/null && mv "$LOG.tmp" "$LOG"
