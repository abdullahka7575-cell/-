# فحص للقراءة: هل وصل إشعار طويق باي، وماذا رد عليه الخادم؟ لا يعرض أسراراً ولا بيانات عملاء. مع replay يعيد قراءة الإشعارات المرفوضة
P=alrewaq-alennaby; D=https://$P-default-rtdb.asia-southeast1.firebasedatabase.app
gcloud config set project $P -q 2>/dev/null
echo "== WEBHOOK CALLS (time status agent)"
gcloud logging read 'resource.labels.service_name="tuwaiqwebhook" AND httpRequest.requestMethod="POST"' --freshness=2h --limit=25 --format='value(timestamp.date("%H:%M:%S"),httpRequest.status,httpRequest.userAgent)' | cut -c1-90
echo "== WEBHOOK ERRORS"
gcloud logging read 'resource.labels.service_name="tuwaiqwebhook" AND textPayload:"webhook"' --freshness=2h --limit=5 --format='value(textPayload)' | cut -c1-200
echo "== PAY LOG"
gcloud logging read 'resource.labels.service_name="tuwaiqpay" AND (textPayload:"bill " OR textPayload:"pay ")' --freshness=1h --limit=4 --format='value(textPayload)' | cut -c1-260
T=$(gcloud auth print-access-token)
q() { curl -s -m 20 -H "Authorization: Bearer $T" "$D/$1.json"; }
echo "== SAVED EVENTS"
q paymentEvents | python3 -c '
import json,sys
d=json.load(sys.stdin) or {}
if "error" in d: print(d["error"]); d={}
for e in sorted(d.values(), key=lambda e:e.get("at",0))[-5:]:
    try: t=json.loads(e.get("raw","")).get("transactionDetails") or {}
    except Exception: t={}
    b=t.get("bill") or {}
    print(e.get("result"), "| bill", b.get("id"), b.get("status"), b.get("amount"), "| tx", t.get("transactionStatus"), "len", len(str(t.get("transactionId") or "")))
print(len(d),"events")'
echo "== SECRET LENGTH: $(gcloud secrets versions access latest --secret=tuwaiq-webhook | tr -d '\n' | wc -c)"
echo "== NEW CODE DOWNLOADED: $(grep -c MISMATCH_BILL ~/tuwaiq/index.js 2>/dev/null)"
echo "== PAID BILLS (order status payment)"
q payments | python3 -c '
import json,sys
for k,v in (json.load(sys.stdin) or {}).items():
    if isinstance(v,dict): print(k, v.get("billId"), "PAID" if v.get("paidAt") else "not paid")' | tail -6 | while read -r id rest; do
  echo "$id $rest | order $(q "orders/$id/status") $(q "orders/$id/payment/status")"; done
if [ "$1" = replay ]; then
  S=$(gcloud secrets versions access latest --secret=tuwaiq-webhook)
  echo "== REPLAY"; curl -s -m 60 -X POST https://asia-southeast1-$P.cloudfunctions.net/tuwaiqWebhook -H "X-Alrewaq-Secret: $S" -H 'Content-Type: application/json' -d '{"replay":true}'; echo
fi
