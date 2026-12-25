P=alrewaq-alennaby; R=asia-southeast1; H=https://$R-$P.cloudfunctions.net; I=alrewaq-alennaby-default-rtdb
cd "$(dirname "$0")" || exit 1
gcloud config set project $P -q 2>/dev/null
N=$(gcloud projects describe $P --format='value(projectNumber)'); SA=$N-compute@developer.gserviceaccount.com
gcloud secrets describe tuwaiq-webhook >/dev/null 2>&1 || { echo "WRONG ACCOUNT OR PROJECT"; exit 1; }
echo "Preparing..."
gcloud services enable cloudfunctions.googleapis.com run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com eventarc.googleapis.com cloudscheduler.googleapis.com pubsub.googleapis.com firebasedatabase.googleapis.com -q >setup.log 2>&1 || { echo "SETUP FAILED"; tail -8 setup.log; exit 1; }
gcloud beta services identity create --service=eventarc.googleapis.com --project=$P -q >>setup.log 2>&1
gcloud projects add-iam-policy-binding $P --member=serviceAccount:$SA --role=roles/eventarc.eventReceiver --condition=None -q >>setup.log 2>&1 || { echo "PERMISSION FAILED"; tail -5 setup.log; exit 1; }
# مفتاح الإشعارات يُنشأ مرة وحدة: لو تغير تتوقف إشعارات كل الأجهزة المسجلة
if ! gcloud secrets describe push-vapid >/dev/null 2>&1; then
  node -e 'const e=require("crypto").createECDH("prime256v1");e.generateKeys();process.stdout.write(JSON.stringify({publicKey:e.getPublicKey("base64url"),privateKey:Buffer.concat([Buffer.alloc(32),e.getPrivateKey()]).subarray(-32).toString("base64url")}))' | gcloud secrets create push-vapid --data-file=- >>setup.log 2>&1 || { echo "KEY FAILED"; tail -5 setup.log; exit 1; }
fi
gcloud secrets add-iam-policy-binding push-vapid --member=serviceAccount:$SA --role=roles/secretmanager.secretAccessor >>setup.log 2>&1 || { echo "KEY FAILED"; tail -5 setup.log; exit 1; }
C="--gen2 --region=$R --runtime=nodejs22 --source=. --memory=512Mi --cpu=1 --max-instances=5 -q"
dep() { # name tries args...
  local n=$1 t=$2 i; shift 2
  for i in $(seq $t); do
    gcloud functions deploy $n --entry-point=$n $C "$@" >$n.log 2>&1 && { echo "$n deployed"; return 0; }
    [ $i = $t ] || { echo "$n: trying again ($i)..."; sleep "${WAIT:-45}"; }
  done
  echo "$n FAILED"; tail -15 $n.log; return 1
}
echo "Deploying, please wait a few minutes..."
dep push 2 --trigger-http --allow-unauthenticated --concurrency=20 --timeout=180 --set-secrets=VAPID=push-vapid:latest,WEBHOOK_SECRET=tuwaiq-webhook:latest & A=$!
# أول مرة تحتاج Google دقايق حتى تفعّل صلاحية متابعة قاعدة البيانات، فنعيد المحاولة
dep pushOrder 5 --concurrency=20 --set-secrets=VAPID=push-vapid:latest --trigger-location=$R --trigger-event-filters=type=google.firebase.database.ref.v1.written --trigger-event-filters=instance=$I --trigger-event-filters-path-pattern='ref=orders/{id}' & B=$!
dep sweepUnpaid 2 --trigger-http --no-allow-unauthenticated --timeout=60 --set-secrets=VAPID=push-vapid:latest & D=$!
wait $A; X=$?; wait $B; Y=$?; wait $D; Z=$?; [ $X$Y$Z = 000 ] || { echo "NOT READY"; exit 1; }
gcloud run services add-iam-policy-binding pushorder --region=$R --member=serviceAccount:$SA --role=roles/run.invoker -q >>setup.log 2>&1 || { echo "PERMISSION FAILED"; tail -5 setup.log; exit 1; }
gcloud run services add-iam-policy-binding sweepunpaid --region=$R --member=serviceAccount:$SA --role=roles/run.invoker -q >>setup.log 2>&1 || { echo "PERMISSION FAILED"; tail -5 setup.log; exit 1; }
# كل دقيقة: إلغاء الطلبات التي انتهت مهلة دفعها
U=$(gcloud functions describe sweepUnpaid --gen2 --region=$R --format='value(serviceConfig.uri)'); W=create
gcloud scheduler jobs describe cancel-unpaid --location=$R >/dev/null 2>&1 && W=update
gcloud scheduler jobs $W http cancel-unpaid --location=$R --schedule='* * * * *' --time-zone=Asia/Riyadh --uri="$U" --http-method=POST --oidc-service-account-email=$SA --oidc-token-audience="$U" --attempt-deadline=60s -q >>setup.log 2>&1 || { echo "TIMER FAILED"; tail -5 setup.log; exit 1; }
S=$(gcloud secrets versions access latest --secret=tuwaiq-webhook)
for i in 1 2 3 4; do
  echo "Checking ($i)..."; T=$(curl -s -m 170 -X POST $H/push -H "X-Alrewaq-Secret: $S" -H 'Content-Type: application/json' -d '{}')
  [ "$T" = '{"trigger":true,"cancel":true}' ] && { echo READY; exit 0; }
  sleep "${WAIT:-30}"
done
echo "NOT READY: ${T:0:300}"; gcloud functions logs read pushOrder --gen2 --region=$R --limit=8 2>/dev/null; exit 1
