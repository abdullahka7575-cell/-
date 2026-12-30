# ملخص مبيعات اليوم وأمس حسب طريقة الدفع. قراءة فقط، ما يغير أي شي، وما يطبع بيانات العملاء
U=${DB:-https://alrewaq-alennaby-default-rtdb.asia-southeast1.firebasedatabase.app}; Q=${NS:+?ns=$NS}
A=$(TZ=Asia/Riyadh date +%F); B=$(TZ=Asia/Riyadh date -d yesterday +%F); D=$(mktemp -d); trap 'rm -rf "$D"' EXIT
T=${TOKEN:-$(gcloud auth print-access-token 2>/dev/null)}; [ -n "$T" ] || { echo "LOGIN NEEDED"; exit 1; }
g() { curl -fsS -m 40 -H "Authorization: Bearer $T" "$U/$1.json$Q" -o "$D/$2" 2>"$D/err" || { [ -z "$DB" ] && firebase database:get "/$1" --project alrewaq-alennaby --instance alrewaq-alennaby-default-rtdb -o "$D/$2" >/dev/null 2>&1; } || { echo "READ FAILED: $(cat "$D/err")"; exit 1; }; }
g orders o; g archive/$B b; g archive/$A a
python3 - "$D" $B $A <<'P'
import json,sys,re,datetime as t
d,days=sys.argv[1],sys.argv[2:]
al={}
for f in 'bao':
    j=json.load(open(d+'/'+f)) or {}
    for k,o in (enumerate(j) if isinstance(j,list) else j.items()):
        if isinstance(o,dict) and o.get('ts') and not o.get('isDemo'): al[str(o.get('id') or k)]=o
def kind(o):
    p=o.get('payment'); p=p if isinstance(p,dict) else {'method':p or ''}
    if p.get('status')=='REFUNDED': return 'REFUNDED'
    if p.get('status')=='CAPTURED': return 'ONLINE'
    h=str(p.get('method') or '') or ''.join(re.findall(r'الدفع\s*:\s*([^|)]+)',str(o.get('customer') or ''))[:1])
    return 'CASH' if re.search('كاش|نقد',h) else 'CARD' if re.search('شبكة|عند الاستلام',h) else 'NOT PAID'
day=lambda o:(t.datetime.fromtimestamp(o['ts']/1000,t.timezone.utc)+t.timedelta(hours=3)).strftime('%Y-%m-%d')
num=lambda o:float(o.get('total') or 0)
both=0
for x in days:
    L=[o for o in al.values() if day(o)==x]; done=[o for o in L if str(o.get('status')).upper()=='DONE']
    print('\n=====',x,'=====')
    for k in ('ONLINE','CARD','CASH','REFUNDED','NOT PAID'):
        s=[o for o in done if kind(o)==k]
        if s or k in('ONLINE','CARD','CASH'): print(f"{k:9} {len(s):3} orders  {sum(map(num,s)):9.2f} SAR")
    print(f"{'TOTAL':9} {len(done):3} orders  {sum(map(num,done)):9.2f} SAR")
    on=[o for o in done if kind(o)=='ONLINE']; both+=sum(map(num,on))
    if on: print('online:',', '.join(f"#{o.get('displayId')}={num(o):g}" for o in sorted(on,key=lambda o:o['ts'])))
    w=[o for o in L if o not in done and kind(o)=='ONLINE']
    if w: print('PAID ONLINE BUT NOT DELIVERED:',', '.join(f"#{o.get('displayId')}={num(o):g} {o.get('status')}" for o in w))
print(f"\nONLINE BOTH DAYS: {both:.2f} SAR")
P
