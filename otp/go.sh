P=alrewaq-alennaby; R=asia-southeast1; H=https://$R-$P.cloudfunctions.net
cd "$(dirname "$0")" || exit 1
gcloud config set project $P -q 2>/dev/null
N=$(gcloud projects describe $P --format='value(projectNumber)'); SA=$N-compute@developer.gserviceaccount.com
gcloud secrets describe tuwaiq-webhook >/dev/null 2>&1 || { echo "WRONG ACCOUNT OR PROJECT"; exit 1; }
ask() { curl -s -m 40 -X POST $H/otp -H 'Origin: https://alrewaqalennaby.com' -H 'Content-Type: application/json' -d "$1"; }
# تجربة إرسال حقيقية لأي رقم
try() {
  while :; do
    echo; read -rp "Test number (05xxxxxxxx), or just Enter to finish: " M </dev/tty; M=$(printf %s "$M" | tr -cd 0-9); [ -n "$M" ] || return 0
    case "$M" in 05????????) M=+966${M#0};; 9665????????) M=+$M;; *) echo "WRONG NUMBER"; continue;; esac
    A=$(ask "{\"action\":\"send\",\"phone\":\"$M\"}"); [ "$A" = '{"ok":true}' ] || { echo "NOT SENT: ${A:0:200}"; gcloud functions logs read otp --gen2 --region=$R --limit=5 2>/dev/null; continue; }
    read -rp "SENT. Type the code that arrived: " C </dev/tty; C=$(printf %s "$C" | tr -cd 0-9)
    case "$(ask "{\"action\":\"verify\",\"phone\":\"$M\",\"code\":\"$C\"}")" in '{"token":'*) echo "CODE WORKS";; *'"CODE"'*) echo "WRONG CODE";; *) echo "CHECK FAILED";; esac
  done
}
[ "$1" = test ] && { try; exit 0; }
# مفتاح Authentica ينكتب هنا بس، وما يظهر على الشاشة. لتغييره: bash go.sh newkey
if [ "$1" = newkey ] || ! gcloud secrets versions access latest --secret=authentica-key >/dev/null 2>&1; then
  while read -rst 1 -n 1000 K </dev/tty; do :; done # أي ضغطات قديمة
  for i in 1 2 3 4 5 6; do
    read -rsp "Paste Authentica API key, then press Enter (it stays hidden): " K </dev/tty; echo
    K=$(printf %s "$K" | tr -d '[:space:]' | sed 's/\x1b\[20[01]~//g'); [ -n "$K" ] || { echo "Nothing arrived, paste it again"; continue; }
    T=$(printf 'X-Authorization: %s' "$K" | curl -s -m 20 -o /dev/null -w '%{http_code}' -H 'Accept: application/json' -H @- https://api.authentica.sa/api/v2/balance)
    [ "$T" = 200 ] && break; echo "KEY NOT ACCEPTED ($T), received ${#K} characters. Copy it again and paste"; K=
  done
  [ -n "$K" ] || { echo "STOPPED, NO KEY"; exit 1; }
  gcloud secrets describe authentica-key >/dev/null 2>&1 || gcloud secrets create authentica-key --replication-policy=automatic -q >setup.log 2>&1
  printf %s "$K" | gcloud secrets versions add authentica-key --data-file=- >>setup.log 2>&1 || { echo "KEY FAILED"; tail -5 setup.log; exit 1; }
  unset K; echo "Key saved"
fi
echo "Preparing..."
gcloud services enable iamcredentials.googleapis.com -q >>setup.log 2>&1 || { echo "SETUP FAILED"; tail -5 setup.log; exit 1; }
gcloud secrets add-iam-policy-binding authentica-key --member=serviceAccount:$SA --role=roles/secretmanager.secretAccessor >>setup.log 2>&1 || { echo "KEY FAILED"; tail -5 setup.log; exit 1; }
# يسمح للخادم يوقع دخول العميل بعد ما يتأكد من الرمز
gcloud iam service-accounts add-iam-policy-binding $SA --member=serviceAccount:$SA --role=roles/iam.serviceAccountTokenCreator --condition=None -q >>setup.log 2>&1 || { echo "PERMISSION FAILED"; tail -5 setup.log; exit 1; }
echo "Deploying, please wait a few minutes..."
for i in 1 2; do
  gcloud functions deploy otp --entry-point=otp --gen2 --region=$R --runtime=nodejs22 --source=. --memory=512Mi --cpu=1 --max-instances=5 --concurrency=20 --timeout=60 --trigger-http --allow-unauthenticated --set-secrets=SMS_KEY=authentica-key:latest,WEBHOOK_SECRET=tuwaiq-webhook:latest -q >otp.log 2>&1 && break
  [ $i = 2 ] && { echo "DEPLOY FAILED"; tail -15 otp.log; exit 1; }; echo "trying again..."; sleep "${WAIT:-30}"
done
S=$(gcloud secrets versions access latest --secret=tuwaiq-webhook)
for i in 1 2 3 4 5 6; do
  echo "Checking ($i)..."; T=$(printf 'X-Alrewaq-Secret: %s' "$S" | curl -s -m 60 -X POST $H/otp -H @- -H 'Content-Type: application/json' -d '{}')
  case "$T" in *'"key":true,"sign":true'*) echo "$T"; echo READY; try; exit 0;; esac
  sleep "${WAIT:-30}"
done
echo "NOT READY: ${T:0:400}"; exit 1
