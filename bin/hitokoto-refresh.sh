#!/bin/bash
# 定期更新「每日一句」语料库（一言 j 分类 = 网易云热评）
# 源：https://github.com/hitokoto-osc/sentences-bundle
DEST=/home/aumnce/ha/config/www/hitokoto/j.json
TMP=/tmp/hitokoto_j.json
LOG=/home/aumnce/hitokoto-refresh.log

URLS=(
  "https://cdn.jsdelivr.net/gh/hitokoto-osc/sentences-bundle@latest/sentences/j.json"
  "https://raw.githubusercontent.com/hitokoto-osc/sentences-bundle/master/sentences/j.json"
  "https://fastly.jsdelivr.net/gh/hitokoto-osc/sentences-bundle@latest/sentences/j.json"
)

ok=0
for u in "${URLS[@]}"; do
  if curl -sf -m 30 "$u" -o "$TMP"; then
    # 校验：必须是 JSON 数组且元素够多
    n=$(python3 - "$TMP" <<'PY'
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    print(0)
    raise SystemExit
print(len(d) if isinstance(d, list) else 0)
PY
)
    if [ "$n" -gt 50 ]; then
      cp "$TMP" "$DEST"
      echo "$(date '+%F %T') 更新成功：$n 条  源=${u%%/*}//${u#*//}" >> "$LOG"
      ok=1
      break
    fi
  fi
done

if [ "$ok" -eq 0 ]; then
  echo "$(date '+%F %T') 更新失败，保留旧语料" >> "$LOG"
fi

# 日志只留 100 行
tail -n 100 "$LOG" > "$LOG.tmp" 2>/dev/null && mv "$LOG.tmp" "$LOG"
