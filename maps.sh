# يجهّز خرائط قوقل للموقع: تفعيل الخدمتين، حد يومي ضمن المجاني، ومفتاح لا يعمل إلا على دومين الموقع
P=alrewaq-alennaby; DB=https://alrewaq-alennaby-default-rtdb.asia-southeast1.firebasedatabase.app; NAME=alrewaq-site-maps; DAY=300
gcloud config set project $P -q 2>/dev/null
echo "Turning on Google Maps..."
gcloud services enable maps-backend.googleapis.com routes.googleapis.com apikeys.googleapis.com serviceusage.googleapis.com -q >maps.log 2>&1 || { echo "ENABLE FAILED"; tail -8 maps.log; exit 1; }
sleep "${WAIT:-20}"
limit() { # service: كل حد يومي للمشروع يصبح DAY، ولا نكمل إذا لم نجد حداً يومياً
  gcloud alpha services quota list --service=$1 --consumer=projects/$P --format=json -q >q.json 2>>maps.log || return 1
  local list; list=$(python3 -c '
import json
for m in json.load(open("q.json")):
    if any(l.get("unit")=="1/d/{project}" for l in m.get("consumerQuotaLimits",[])): print(m["metric"])')
  [ -n "$list" ] || return 1
  local m; for m in $list; do gcloud alpha services quota update --service=$1 --consumer=projects/$P --metric="$m" --unit='1/d/{project}' --value=$DAY --force -q >>maps.log 2>&1 </dev/null || return 1; done
}
for s in maps-backend.googleapis.com routes.googleapis.com; do
  if limit $s; then echo "Daily limit $DAY set: $s"; else
    echo "DAILY LIMIT NOT SET: $s"; echo "(nothing was switched on for customers)"
    python3 -c '
import json
for m in json.load(open("q.json")): print(m.get("metric"), [l.get("unit") for l in m.get("consumerQuotaLimits",[])])' 2>/dev/null | head -20
    tail -4 maps.log; exit 1; fi
done
find_key() { gcloud services api-keys list --filter="displayName=$NAME" --format='value(name)' -q 2>>maps.log | head -1; }
R="--allowed-referrers=https://alrewaqalennaby.com/*,https://www.alrewaqalennaby.com/* --api-target=service=maps-backend.googleapis.com --api-target=service=routes.googleapis.com"
K=$(find_key)
if [ -n "$K" ]; then gcloud services api-keys update "$K" $R -q >>maps.log 2>&1; else gcloud services api-keys create --display-name=$NAME $R -q >>maps.log 2>&1; fi || { echo "KEY FAILED"; tail -8 maps.log; exit 1; }
K=${K:-$(find_key)}; V=$(gcloud services api-keys get-key-string "$K" --format='value(keyString)' -q 2>>maps.log)
[[ $V =~ ^AIza[A-Za-z0-9_-]{30,}$ ]] || { echo "KEY FAILED"; exit 1; }
saved() { [ "$(curl -s "$DB/settings/mapsKey.json")" = "\"$V\"" ]; }
curl -s -o /dev/null -X PUT -H "Authorization: Bearer $(gcloud auth print-access-token 2>/dev/null)" -d "\"$V\"" "$DB/settings/mapsKey.json"
if ! saved; then
  mkdir -p ~/mapsave && cd ~/mapsave && npm i --silent --no-audit --no-fund firebase-admin >/dev/null 2>&1
  V="$V" DB="$DB" P="$P" timeout 60 node -e 'const a=require("firebase-admin");a.initializeApp({credential:a.credential.applicationDefault(),projectId:process.env.P,databaseURL:process.env.DB});a.database().ref("settings/mapsKey").set(process.env.V).then(()=>process.exit(0),()=>process.exit(1))' >/dev/null 2>&1
fi
saved && echo "READY" || { echo "SAVE FAILED"; exit 1; }
