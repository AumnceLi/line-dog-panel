#!/usr/bin/env python3
"""通过 CDP 检查 kiosk 视口尺寸（窗口被缩小的话 innerWidth 会很小）。"""
import json
import sys
import urllib.request

sys.path.insert(0, '/home/aumnce/bin')


def cdp_eval(ws_url, expr):
    from ws import WS as _WS
    base, _, rest = ws_url.partition('/devtools/')
    host, _, port = base.replace('ws://', '').rpartition(':')
    w = _WS(host, int(port), '/devtools/' + rest, timeout=15)
    w.send(json.dumps({'id': 1, 'method': 'Runtime.evaluate',
                       'params': {'expression': expr, 'returnByValue': True}}))
    for _ in range(8):
        try:
            msg = json.loads(w.recv())
        except Exception:
            break
        if msg.get('id') == 1:
            w.close()
            return msg
    w.close()
    return None


try:
    targets = json.loads(urllib.request.urlopen('http://127.0.0.1:9222/json/list', timeout=10).read())
except Exception as e:
    print('CDP unavailable:', e)
    raise SystemExit(2)

page = next((t for t in targets if t.get('type') == 'page'), None)
if not page:
    print('no page target')
    raise SystemExit(2)

res = cdp_eval(page['webSocketDebuggerUrl'],
               'JSON.stringify({w:window.innerWidth,h:window.innerHeight,dpr:window.devicePixelRatio})')
if not res or 'result' not in res:
    print('eval failed:', str(res)[:200])
    raise SystemExit(2)

val = json.loads(res['result']['result']['value'])
w, h = val['w'], val['h']
print(f'viewport: {w}x{h} dpr={val["dpr"]}')
ok = w >= 1000 and h >= 560
print('FULLSCREEN' if ok else 'NOT-FULLSCREEN')
raise SystemExit(0 if ok else 1)
