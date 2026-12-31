# فحص رسائل الدخول في Google. قراءة فقط، ما يغير أي شي وما يطبع أرقام العملاء
P=${P:-alrewaq-alennaby}; T=${TOKEN:-$(gcloud auth print-access-token 2>/dev/null)}; [ -n "$T" ] || { echo "LOGIN NEEDED"; exit 1; }
I=${ID_API:-https://identitytoolkit.googleapis.com}; M=${MON_API:-https://monitoring.googleapis.com}; D=$(mktemp -d); trap 'rm -rf "$D"' EXIT
g() { curl -sS -m 40 -G -H "Authorization: Bearer $T" -H "x-goog-user-project: $P" "$@"; }
S=$(date -u -d '9 days ago' +%FT%TZ); E=$(date -u +%FT%TZ)
g "$I/admin/v2/projects/$P/config" >"$D/c" &
g "$I/v1/projects/$P/accounts:batchGet" --data-urlencode maxResults=1000 >"$D/u" &
g "$M/v3/projects/$P/timeSeries" --data-urlencode 'filter=metric.type="serviceruntime.googleapis.com/api/request_count" AND resource.type="consumed_api" AND resource.labels.service="identitytoolkit.googleapis.com"' --data-urlencode "interval.startTime=$S" --data-urlencode "interval.endTime=$E" --data-urlencode aggregation.alignmentPeriod=3600s --data-urlencode aggregation.perSeriesAligner=ALIGN_SUM --data-urlencode aggregation.crossSeriesReducer=REDUCE_SUM --data-urlencode aggregation.groupByFields=resource.labels.method --data-urlencode aggregation.groupByFields=metric.labels.response_code >"$D/m" &
wait
python3 - "$D" <<'P'
import json,sys,datetime as t,collections as C
def rd(f):
    try: j=json.load(open(sys.argv[1]+'/'+f))
    except Exception: print('READ FAILED',f); return {}
    if 'error' in j: print('READ FAILED',f,str(j['error'].get('message'))[:200]); return {}
    return j
k=t.timedelta(hours=3); c=rd('c'); u=rd('u'); m=rd('m')
if c:
    print('PHONE LOGIN ON:',(c.get('signIn') or {}).get('phoneNumber',{}).get('enabled'))
    print('ALLOWED COUNTRIES:',json.dumps(c.get('smsRegionConfig') or 'NOT SET')[:200])
    r=c.get('recaptchaConfig') or {}; print('RECAPTCHA:',r.get('phoneEnforcementState','default'),'| SMS TOLL FRAUD:',r.get('useSmsTollFraudProtection',False),json.dumps(r.get('tollFraudManagedRules') or '')[:160])
    print('PLAN:',c.get('subtype') or '-','| QUOTA:',json.dumps(c.get('quota') or '-')[:160])
if m:
    d=C.defaultdict(C.Counter); h=[]
    for s in m.get('timeSeries',[]):
        x=s['resource']['labels'].get('method','?').split('.')[-1]; code=s['metric'].get('labels',{}).get('response_code','?')
        if 'SendVerificationCode' not in x: continue
        for p in s['points']:
            n=int(p['value'].get('int64Value',0) or p['value'].get('doubleValue',0)); a=t.datetime.strptime(p['interval']['endTime'][:19],'%Y-%m-%dT%H:%M:%S')+k-t.timedelta(seconds=1)
            if n: d[a.strftime('%m-%d')][code]+=n; h.append((a.strftime('%m-%d %H:00'),code,n))
    print('\nCODES REQUESTED PER DAY (200 = sent, 400 = refused, 503 = error 39)')
    for x in sorted(d): print(x,' '.join(f'{q}:{n}' for q,n in sorted(d[x].items())))
    if not d: print('none found')
    bad=sorted(x for x in h if x[1]!='200')[-15:]
    if bad: print('failed by hour:',', '.join(f'{a} [{b}]x{n}' for a,b,n in bad))
if u:
    N={'50':'STC','53':'STC','55':'STC','54':'MOBILY','56':'MOBILY','58':'ZAIN','59':'ZAIN','57':'OTHER','51':'OTHER','52':'OTHER'}; days=C.defaultdict(C.Counter); tot=C.Counter()
    for a in u.get('users',[]):
        f=a.get('phoneNumber') or ''
        if not f.startswith('+9665'): continue
        z=N.get(f[4:6],'OTHER'); tot[z]+=1; days[(t.datetime.fromtimestamp(int(a['createdAt'])/1000,t.timezone.utc)+k).strftime('%m-%d')][z]+=1
    print('\nCUSTOMERS WHO GOT THE CODE (by number prefix, first login)')
    for x in sorted(days)[-9:]: print(x,' '.join(f'{q}:{n}' for q,n in days[x].most_common()))
    print('TOTAL',' '.join(f'{q}:{n}' for q,n in tot.most_common()) or 0)
print('\nDONE')
P
