# يعمل على الخادم السعودي: يمرر اتصال خادم الدفع إلى طويق باي فقط. المحتوى يبقى مشفراً من الطرفين
[ "$(id -u)" = 0 ] || { echo "NEED ROOT"; exit 1; }
command -v python3 >/dev/null && command -v systemctl >/dev/null || { echo "WRONG SYSTEM, choose Ubuntu"; exit 1; }
C=$(python3 - <<'P'
import urllib.request, urllib.error
try: print(urllib.request.urlopen('https://onboarding-prod.tuwaiqpay.com.sa/api/v1/auth/authenticate', timeout=20).status)
except urllib.error.HTTPError as e: print(e.code)
except Exception as e: print('ERR', e)
P
)
echo "Tuwaiq from this server: $C"
[ "$C" = 405 ] || { echo "BLOCKED FROM THIS SERVER"; exit 1; }
mkdir -p /opt/pay-relay; cat > /opt/pay-relay/relay.py <<'P'
import asyncio, hashlib, hmac, os, time
KEY = os.environ['RELAY_KEY'].encode()
UP = os.environ.get('RELAY_UP', 'onboarding-prod.tuwaiqpay.com.sa:443').rsplit(':', 1)
seen = {}
def allowed(line):
    try: ts, nonce, mac = line.decode().split()
    except Exception: return False
    now = time.time()
    for n in [n for n, t in seen.items() if now - t > 300]: del seen[n]
    if not hmac.compare_digest(hmac.new(KEY, f'{ts} {nonce}'.encode(), hashlib.sha256).hexdigest().encode(), mac.encode()): return False
    if not ts.isdigit() or abs(now - int(ts)) > 120 or nonce in seen: return False
    seen[nonce] = now
    return True
async def pipe(r, w):
    try:
        while True:
            d = await asyncio.wait_for(r.read(65536), 90)
            if not d: break
            w.write(d); await w.drain()
    except Exception: pass
    finally: w.close()
async def handle(r, w):
    try:
        if not allowed(await asyncio.wait_for(r.readuntil(b'\n'), 10)): w.close(); return
        ur, uw = await asyncio.wait_for(asyncio.open_connection(UP[0], int(UP[1])), 15)
    except Exception: w.close(); return
    await asyncio.gather(pipe(r, uw), pipe(ur, w))
async def main():
    s = await asyncio.start_server(handle, '0.0.0.0', int(os.environ.get('RELAY_PORT', 8443)), limit=65536)
    async with s: await s.serve_forever()
asyncio.run(main())
P
(umask 077; echo "RELAY_KEY=$KEY" > /etc/pay-relay.env)
cat > /etc/systemd/system/pay-relay.service <<'S'
[Unit]
After=network-online.target
Wants=network-online.target
[Service]
EnvironmentFile=/etc/pay-relay.env
ExecStart=/usr/bin/python3 /opt/pay-relay/relay.py
DynamicUser=yes
NoNewPrivileges=yes
Restart=always
RestartSec=3
[Install]
WantedBy=multi-user.target
S
command -v ufw >/dev/null && ufw status | grep -q "Status: active" && ufw allow 8443/tcp >/dev/null
systemctl daemon-reload && systemctl enable -q pay-relay && systemctl restart pay-relay && sleep 2 && systemctl is-active -q pay-relay || { echo "RELAY FAILED"; journalctl -u pay-relay -n 10 --no-pager; exit 1; }
echo "SAUDI SERVER OK"
