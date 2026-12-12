#!/usr/bin/env python3
"""ha-netd — tiny network control panel for the 线条小狗 panel (localhost only)."""
import json
import shutil
import os
import re
import subprocess
import urllib.request
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BIND = '127.0.0.1'
PORT = 8090
PANEL = 'http://127.0.0.1:8123/line-dog/home?theme=line_dog&kiosk'


def run(cmd, timeout=25):
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        return p.returncode, (p.stdout or '').strip(), (p.stderr or '').strip()
    except Exception as e:  # noqa: BLE001
        return 1, '', str(e)


def sh(cmd, **kw):
    return run(['/bin/sh', '-c', cmd], **kw)


def status():
    out = {'host': '', 'ips': [], 'ssid': '', 'signal': '', 'gw': '', 'uptime': '',
           'temp': '', 'wifi_on': False, 'ts': time.strftime('%H:%M:%S')}
    _, out['host'], _ = run(['hostname'])
    _, ipout, _ = run(['ip', '-4', '-o', 'addr', 'show'])
    for line in ipout.splitlines():
        m = re.match(r'\d+:\s+(\S+)\s+inet\s+(\d+\.\d+\.\d+\.\d+)', line)
        if m and not m.group(1).startswith(('docker', 'veth', 'br-')):
            out['ips'].append({'if': m.group(1), 'addr': m.group(2)})
    _, radio, _ = run(['nmcli', '-t', '-f', 'WIFI', 'radio'])
    out['wifi_on'] = radio.strip() == 'enabled'
    _, wifi, _ = run(['nmcli', '-t', '-f', 'ACTIVE,SSID,SIGNAL', 'dev', 'wifi'])
    for line in wifi.splitlines():
        parts = line.split(':')
        if parts and parts[0] == 'yes':
            out['ssid'] = parts[1] if len(parts) > 1 else ''
            out['signal'] = parts[2] if len(parts) > 2 else ''
    if not out['ssid'] and not out['wifi_on']:
        out['ssid'] = 'WiFi 已关闭'
    _, dev, _ = run(['nmcli', '-t', '-f', 'DEVICE,TYPE,STATE,CONNECTION', 'device', 'status'])
    out['devices'] = [{'dev': a, 'type': b, 'state': c, 'conn': d}
                      for a, b, c, d in (l.split(':') for l in dev.splitlines() if l.count(':') >= 3)]
    _, route, _ = run(['ip', '-4', 'route', 'show', 'default'])
    m = re.search(r'via (\d+\.\d+\.\d+\.\d+)', route)
    out['gw'] = m.group(1) if m else ''
    _, up, _ = run(['uptime', '-p'])
    out['uptime'] = up
    try:
        out['temp'] = open('/sys/class/thermal/thermal_zone0/temp').read().strip()
        out['temp'] = f'{int(out["temp"]) / 1000:.1f}°C'
    except Exception:
        out['temp'] = ''
    return out


def wifi_list():
    _, txt, _ = run(['nmcli', '-t', '-f', 'IN-USE,SSID,SIGNAL,SECURITY', 'dev', 'wifi', 'list', '--rescan', 'yes'], timeout=35)
    seen, out = set(), []
    for line in txt.splitlines():
        parts = line.split(':')
        if len(parts) < 4:
            continue
        inuse, ssid, sig, sec = parts[0], ':'.join(parts[1:-2]), parts[-2], parts[-1]
        if not ssid or ssid in seen:
            continue
        seen.add(ssid)
        out.append({'inuse': inuse.strip() == '*', 'ssid': ssid, 'signal': sig, 'security': sec})
    out.sort(key=lambda x: (-int(x['signal'] or 0)))
    return out[:12]


def action(cmd, payload):
    if cmd == 'rescan':
        return 0, 'ok'
    if cmd == 'wifi-on':
        rc, o, e = run(['nmcli', 'radio', 'wifi', 'on'])
    elif cmd == 'wifi-off':
        rc, o, e = run(['nmcli', 'radio', 'wifi', 'off'])
    elif cmd == 'net-restart':
        rc, o, e = run(['systemctl', 'restart', 'NetworkManager'], timeout=60)
    elif cmd == 'reconnect':
        st = status()
        dev = next((d['dev'] for d in st['devices'] if d['type'] == 'wifi' and d['conn'] not in ('', '--')), 'wlan0')
        run(['nmcli', 'device', 'disconnect', dev])
        time.sleep(1)
        rc, o, e = run(['nmcli', 'device', 'connect', dev], timeout=60)
    elif cmd == 'connect':
        ssid = str(payload.get('ssid', ''))
        pwd = str(payload.get('password', ''))
        if not ssid:
            return 2, 'missing ssid'
        args = ['nmcli', 'device', 'wifi', 'connect', ssid]
        if pwd:
            args += ['password', pwd]
        rc, o, e = run(args, timeout=90)
    elif cmd == 'reboot':
        rc, o, e = run(['systemctl', 'reboot'], timeout=10)
        return 0, 'rebooting'
    else:
        return 2, 'unknown command'
    return rc, (o or e)[:400]


PAGE = """<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>树莓派网络</title><style>
*{box-sizing:border-box}
body{margin:0;padding:14px;font-family:"ZCOOL KuaiLe","Noto Sans SC",system-ui,sans-serif;
 background:linear-gradient(180deg,#0b1224 0%,#16233c 55%,#24344f 100%);color:#2B2B2B;min-height:100vh}
h1{font-size:20px;color:#FFFDF8;margin:0 0 10px 4px;text-shadow:2px 2px 0 #2B2B2B}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.card{background:rgba(255,253,248,.82);border:3px solid #2B2B2B;border-radius:24px;
 box-shadow:6px 6px 0 #FFD66B;padding:12px 16px}
.card.blue{box-shadow:6px 6px 0 #A8D8EA}.card.pink{box-shadow:6px 6px 0 #FFB7C5}
.card.green{box-shadow:6px 6px 0 #DCFCE7}
.k{font-size:12px;color:#7A7A7A}.v{font-size:19px;margin-top:2px}
.row{display:flex;justify-content:space-between;align-items:center;gap:8px}
button{font-family:inherit;font-size:15px;padding:10px 14px;border-radius:18px;border:3px solid #2B2B2B;
 background:#FFFDF8;box-shadow:4px 4px 0 #FFD66B;cursor:pointer;margin:4px 6px 4px 0}
button:active{transform:translate(2px,2px);box-shadow:2px 2px 0 #FFD66B}
button.warn{box-shadow:4px 4px 0 #FFB7C5}
.wifi{display:flex;justify-content:space-between;align-items:center;padding:8px 4px;border-bottom:2px dashed #E6D9BE}
.wifi:last-child{border-bottom:none}
.wifi b{font-weight:normal;font-size:15px}
.wifi small{color:#8A8A8A}
input{font-family:inherit;font-size:15px;padding:8px 10px;border-radius:14px;border:3px solid #2B2B2B;width:100%}
.hint{color:#FFFDF8;font-size:12px;margin:8px 4px;opacity:.8}
#msg{color:#FFFDF8;font-size:13px;margin:8px 4px;min-height:18px}
</style></head><body>
<h1>🐶 树莓派网络</h1>
<div id="msg"></div>
<div class="grid">
 <div class="card"><div class="k">主机名</div><div class="v" id="host">—</div></div>
 <div class="card blue"><div class="k">WiFi</div><div class="v" id="ssid">—</div></div>
 <div class="card pink"><div class="k">IP 地址</div><div class="v" id="ips">—</div></div>
 <div class="card green"><div class="k">网关 / 温度 / 运行</div><div class="v" id="misc" style="font-size:14px">—</div></div>
</div>
<div class="card green" style="margin-top:12px">
 <div class="k">网络接口</div><div class="v" id="devs" style="font-size:14px">—</div>
</div>
<div class="card" style="margin-top:12px">
 <div class="row"><div class="k">可用 WiFi</div><button onclick="act('rescan')">重新扫描</button></div>
 <div id="wifi"></div>
 <div style="margin-top:10px"><input id="pwd" type="password" placeholder="密码（开放网络留空）"></div>
</div>
<div style="margin-top:12px">
 <button onclick="act('reconnect')">重连 WiFi</button>
 <button onclick="act('wifi-on')">开 WiFi</button>
 <button onclick="act('wifi-off')" class="warn">关 WiFi</button>
 <button onclick="act('net-restart')" class="warn">重启网络服务</button>
 <button onclick="if(confirm('确定重启树莓派？'))act('reboot')" class="warn">重启树莓派</button>
 <button onclick="goBack()">返回面板</button>
</div>
<div class="hint">仅本机可访问（127.0.0.1:8090）· 改 WiFi 后页面会自动刷新</div>
<script>
function goBack(){
  // 优先用浏览器历史返回：HA 页面从 bfcache 秒开，不会重新加载
  if (history.length > 1) { history.back(); return; }
  location.href = '__PANEL__';
}
function msg(t){document.getElementById('msg').textContent=t||''}
async function refresh(){
 try{
  const s=await (await fetch('/api/status')).json();
  document.getElementById('host').textContent=s.host;
  document.getElementById('ssid').textContent=(s.ssid||'未连接')+(s.signal?(' · '+s.signal+'%'):'');
  document.getElementById('ips').textContent=s.ips.map(i=>i.addr).join(' / ')||'—';
  document.getElementById('misc').textContent=(s.gw||'—')+' · '+(s.temp||'')+' · '+(s.uptime||'');
  document.getElementById('devs').textContent=(s.devices||[]).filter(d=>d.type!=='loopback'&&d.type!=='bridge')
    .map(d=>d.dev+' '+d.state+(d.conn&&d.conn!=='--'&&d.conn?' ('+d.conn+')':'')).join(' · ')||'—';
 }catch(e){msg('读取状态失败')}
}
async function wifis(){
 try{
  const s=await (await fetch('/api/status')).json();
  const l=await (await fetch('/api/wifi')).json();
  const box=document.getElementById('wifi');
  if(!s.wifi_on){ box.innerHTML='<div class="wifi"><small>WiFi 已关闭 —— 点下面「开 WiFi」再扫描</small></div>'; return; }
  if(!l.length){ box.innerHTML='<div class="wifi"><small>没扫到网络，试试「重新扫描」</small></div>'; return; }
  box.innerHTML=l.map(w=>
   '<div class="wifi"><div><b>'+w.ssid+'</b> <small>'+(w.security||'open')+' · '+w.signal+'%</small></div>'+
   '<button onclick="join(\\''+w.ssid.replace(/'/g,"")+'\\')">连接</button></div>').join('');
 }catch(e){}
}
async function join(ssid){
 const p=document.getElementById('pwd').value;
 msg('正在连接 '+ssid+' …');
 const r=await fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({cmd:'connect',ssid:ssid,password:p})});
 const j=await r.json(); msg(j.output||'完成'); setTimeout(refresh,2500);
}
async function act(cmd){
 msg('执行中…');
 const r=await fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cmd:cmd})});
 const j=await r.json(); msg(j.output||'完成');
 setTimeout(()=>{refresh();wifis()},1800);
}
refresh(); wifis(); setInterval(refresh,15000);
</script></body></html>""".replace('__PANEL__', PANEL)




ICS_PATH = '/home/aumnce/ha/config/.storage/local_calendar.personal.ics'
TOKEN_PATH = '/home/aumnce/.llt_todo'


def _ics_field(body, name):
    m = re.search(r'^' + name + r'[^:]*:(.*)$', body, re.M)
    return m.group(1).strip() if m else ''


def ics_events():
    try:
        src = open(ICS_PATH, encoding='utf-8').read()
    except Exception as exc:
        return {'error': str(exc), 'events': []}
    out = []
    for m in re.finditer(r'BEGIN:VEVENT(.*?)END:VEVENT', src, re.S):
        body = m.group(1)
        start = _ics_field(body, 'DTSTART')
        out.append({
            'uid': _ics_field(body, 'UID'),
            'summary': _ics_field(body, 'SUMMARY'),
            'start': start,
            'end': _ics_field(body, 'DTEND'),
            'all_day': 'VALUE=DATE' in body,
            'description': _ics_field(body, 'DESCRIPTION'),
        })
    out.sort(key=lambda e: e['start'])
    return {'events': out}


def reload_calendar():
    try:
        tok = open(TOKEN_PATH, encoding='utf-8').read().strip()
    except Exception:
        return 'no token'
    headers = {'Authorization': 'Bearer ' + tok}
    try:
        req = urllib.request.Request('http://127.0.0.1:8123/api/config/config_entries/entry',
                                     headers=headers)
        entries = json.loads(urllib.request.urlopen(req, timeout=10).read())
        eid = next((e['entry_id'] for e in entries if e.get('domain') == 'local_calendar'), None)
        if not eid:
            return 'entry not found'
        req2 = urllib.request.Request(
            f'http://127.0.0.1:8123/api/config/config_entries/entry/{eid}/reload',
            method='POST', headers=headers)
        urllib.request.urlopen(req2, timeout=20)
        return 'reloaded'
    except Exception as exc:
        return 'reload error: ' + str(exc)


def delete_event(uid):
    if not uid:
        return {'ok': False, 'error': 'uid required'}
    try:
        src = open(ICS_PATH, encoding='utf-8').read()
    except Exception as exc:
        return {'ok': False, 'error': str(exc)}
    removed = 0
    for m in re.finditer(r'BEGIN:VEVENT(.*?)END:VEVENT', src, re.S):
        if _ics_field(m.group(1), 'UID') == uid:
            src = src.replace(m.group(0), '')
            removed += 1
    if not removed:
        return {'ok': False, 'error': 'event not found'}
    src = re.sub(r'\n{3,}', '\n\n', src)
    open(ICS_PATH, 'w', encoding='utf-8').write(src)
    msg = reload_calendar()
    return {'ok': True, 'removed': removed, 'reload': msg}


_prev_cpu = {'idle': 0, 'total': 0}


def _cpu_sample():
    try:
        with open('/proc/stat', encoding='utf-8') as f:
            parts = f.readline().split()
        vals = [int(x) for x in parts[1:]]
        idle = vals[3] + (vals[4] if len(vals) > 4 else 0)
        total = sum(vals)
        return idle, total
    except Exception:
        return None


def _meminfo():
    info = {}
    try:
        with open('/proc/meminfo', encoding='utf-8') as f:
            for line in f:
                key, _, rest = line.partition(':')
                info[key] = int(rest.strip().split()[0])
    except Exception:
        return None
    total = info.get('MemTotal', 0)
    avail = info.get('MemAvailable', info.get('MemFree', 0))
    used = total - avail
    pct = round(used * 100.0 / total, 1) if total else 0
    return {'total_mb': round(total / 1024), 'used_mb': round(used / 1024), 'pct': pct}


def _gpu_mhz():
    _, out, _ = run(['vcgencmd', 'measure_clock', 'v3d'], timeout=5)
    m = re.search(r'=(\d+)', out)
    return round(int(m.group(1)) / 1e6) if m else None


def _temp_c():
    _, out, _ = run(['vcgencmd', 'measure_temp'], timeout=5)
    m = re.search(r'([\d.]+)', out)
    return float(m.group(1)) if m else None


_CPU_NOW = {'pct': None}


def cpu_sampler():
    """每秒采样一次，写入 _CPU_NOW；任何客户端读到的都是同一份 1 秒窗口值。"""
    prev = _cpu_sample()
    while True:
        time.sleep(1)
        cur = _cpu_sample()
        if prev and cur:
            dt = cur[1] - prev[1]
            di = cur[0] - prev[0]
            if dt > 0:
                _CPU_NOW['pct'] = round((dt - di) * 100.0 / dt, 1)
        prev = cur


threading.Thread(target=cpu_sampler, daemon=True).start()


def stats():
    out = {'ts': time.strftime('%H:%M:%S')}
    sample = _cpu_sample()
    pct = _CPU_NOW['pct']
    try:
        load = round(float(open('/proc/loadavg').read().split()[0]), 2)
    except Exception:
        load = None
    try:
        st = shutil.disk_usage('/')
        disk = {'total_gb': round(st.total / 1e9, 1), 'used_gb': round(st.used / 1e9, 1),
                'pct': round(st.used * 100.0 / st.total, 1)}
    except Exception:
        disk = {'total_gb': None, 'used_gb': None, 'pct': None}
    out['cpu'] = {'pct': pct, 'load': load, 'cores': os.cpu_count()}
    out['mem'] = _meminfo() or {'total_mb': None, 'used_mb': None, 'pct': None}
    out['temp_c'] = _temp_c()
    out['gpu_mhz'] = _gpu_mhz()
    out['disk'] = disk
    try:
        up = open('/proc/uptime').read().split()[0]
        out['uptime_h'] = round(float(up) / 3600, 1)
    except Exception:
        out['uptime_h'] = None
    return out


DOG_FILE = '/home/aumnce/dog_position.json'


def dog_get():
    try:
        with open(DOG_FILE, encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return {'idx': 0, 'total': 0, 'ts': 0}


def dog_put(obj):
    try:
        obj['ts'] = int(time.time())
        with open(DOG_FILE, 'w', encoding='utf-8') as f:
            json.dump(obj, f, ensure_ascii=False)
        return True
    except Exception:
        return False


WEATHER_CACHE = '/home/aumnce/weather_cache.json'
WEATHER_URL = 'http://t.weather.itboy.net/api/weather/city/101060101'  # 长春


def _http_get(url, timeout=8):
    import urllib.request
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode('utf-8', 'replace')


def _num(s):
    try:
        return float(''.join(c for c in str(s) if c in '-0123456789.'))
    except Exception:
        return None


def weather_fetch():
    raw = json.loads(_http_get(WEATHER_URL))
    data = raw.get('data', {})
    days = []
    for f in (data.get('forecast') or [])[:7]:
        days.append({
            'date': f.get('ymd'),
            'week': f.get('week'),
            'type': f.get('type'),
            'high': _num(f.get('high')),
            'low': _num(f.get('low')),
            'sunrise': f.get('sunrise'),
            'sunset': f.get('sunset'),
        })
    first = (data.get('forecast') or [{}])[0]
    return {
        'city': (raw.get('cityInfo') or {}).get('city'),
        'temp': _num(data.get('wendu')),
        'type': first.get('type'),
        'wind': first.get('fx'),
        'windlevel': first.get('fl'),
        'humidity': data.get('shidu'),
        'aqi': data.get('pm25'),
        'quality': data.get('quality'),
        'tip': data.get('ganmao'),
        'updated': raw.get('time'),
        'days': days,
        'stale': False,
        'ts': int(time.time()),
    }


def weather_get():
    cached = None
    try:
        with open(WEATHER_CACHE, encoding='utf-8') as f:
            cached = json.load(f)
    except Exception:
        cached = None

    if cached and time.time() - cached.get('ts', 0) < 60:
        return cached

    for _ in range(2):
        try:
            fresh = weather_fetch()
            try:
                with open(WEATHER_CACHE, 'w', encoding='utf-8') as f:
                    json.dump(fresh, f, ensure_ascii=False)
            except Exception:
                pass
            return fresh
        except Exception:
            time.sleep(0.4)

    if cached:
        cached['stale'] = True
        return cached
    return {'error': 'no data', 'stale': True, 'ts': 0}


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _send(self, code, body, ctype='application/json'):
        data = body.encode() if isinstance(body, str) else body
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = self.path.split('?')[0]
        if path == '/api/status':
            self._send(200, json.dumps(status(), ensure_ascii=False))
        elif path == '/api/events':
            self._send(200, json.dumps(ics_events(), ensure_ascii=False))
        elif path == '/api/stats':
            self._send(200, json.dumps(stats(), ensure_ascii=False))
        elif path == '/api/wifi':
            self._send(200, json.dumps(wifi_list(), ensure_ascii=False))
        elif path == '/api/dog':
            self._send(200, json.dumps(dog_get(), ensure_ascii=False))
        elif path == '/api/weather':
            self._send(200, json.dumps(weather_get(), ensure_ascii=False))
        else:
            self._send(200, PAGE, 'text/html; charset=utf-8')

    def do_OPTIONS(self):
        # 浏览器发 POST(application/json) 前的预检
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Access-Control-Max-Age', '86400')
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_POST(self):
        path = self.path.split('?')[0]
        try:
            length = int(self.headers.get('Content-Length', 0))
            payload = json.loads(self.rfile.read(length) or b'{}')
        except Exception:
            payload = {}
        if path == '/api/dog':
            obj = payload if isinstance(payload, dict) else {}
            ok = dog_put({'idx': int(obj.get('idx', 0)), 'total': int(obj.get('total', 0))})
            self._send(200, json.dumps({'ok': ok}, ensure_ascii=False))
            return
        if path == '/api/event/delete':
            res = delete_event(str(payload.get('uid', '')))
            self._send(200 if res.get('ok') else 400, json.dumps(res, ensure_ascii=False))
            return
        if path != '/api/action':
            self._send(404, '{}')
            return
        rc, out = action(str(payload.get('cmd', '')), payload)
        self._send(200 if rc == 0 else 500, json.dumps({'rc': rc, 'output': out}, ensure_ascii=False))


if __name__ == '__main__':
    print('ha-netd on %s:%d' % (BIND, PORT), flush=True)
    ThreadingHTTPServer((BIND, PORT), H).serve_forever()
