P=alrewaq-alennaby; R=asia-southeast1; H=https://$R-$P.cloudfunctions.net
cd "$(dirname "$0")" || exit 1
gcloud config set project $P -q
SA=$(gcloud projects describe $P --format='value(projectNumber)')-compute@developer.gserviceaccount.com
put() { # name  (value from stdin)
  if gcloud secrets describe $1 >/dev/null 2>&1; then gcloud secrets versions add $1 --data-file=- >/dev/null; else gcloud secrets create $1 --data-file=- >/dev/null; fi || return 1
  gcloud secrets add-iam-policy-binding $1 --member=serviceAccount:$SA --role=roles/secretmanager.secretAccessor >/dev/null
}
gcloud secrets describe tuwaiq-webhook >/dev/null 2>&1 || { echo "Run the first setup first"; exit 1; }
if [ "$1" = login ] || ! gcloud secrets describe tuwaiq-pass >/dev/null 2>&1; then
  while :; do
    echo; read -r -p "Tuwaiq Pay mobile (05...) or email: " TW_U; TW_U=$(printf %s "$TW_U" | tr -d ' ')
    case "$TW_U" in *@*|+*) ;; 05*) TW_U="+966${TW_U#0}";; 966*) TW_U="+$TW_U";; "") echo "STOPPED"; exit 1;; esac
    read -r -s -p "Tuwaiq Pay password (hidden while typing): " TW_P; echo
    [ -n "$TW_P" ] && echo "(password received, checking...)" || { echo "(nothing was typed)"; continue; }
    TW_U="$TW_U" TW_P="$TW_P" node login-check.js && break
    echo "Try again, or press Enter to stop."
  done
  printf %s "$TW_U" | put tuwaiq-user && printf %s "$TW_P" | put tuwaiq-pass || { echo FAILED; exit 1; }
  unset TW_P; sleep 20
fi
dep() { # name secrets
  local D="gcloud functions deploy $1 --gen2 --region=$R --runtime=nodejs22 --source=. --entry-point=$1 --trigger-http --allow-unauthenticated --memory=512Mi --cpu=1 --concurrency=20 --max-instances=5 --set-secrets=$2 -q"
  $D >$1.log 2>&1 || { sleep 30; $D >$1.log 2>&1; } || { echo "$1 FAILED"; tail -15 $1.log; return 1; }
  echo "$1 deployed"
}
echo "Deploying, please wait a few minutes..."
dep tuwaiqWebhook WEBHOOK_SECRET=tuwaiq-webhook:latest & A=$!
dep tuwaiqPay TUWAIQ_USER=tuwaiq-user:latest,TUWAIQ_PASS=tuwaiq-pass:latest,WEBHOOK_SECRET=tuwaiq-webhook:latest & B=$!
wait $A; X=$?; wait $B; Y=$?; [ $X$Y = 00 ] || { echo "NOT READY"; exit 1; }
S=$(gcloud secrets versions access latest --secret=tuwaiq-webhook)
c() { curl -s -o /dev/null -w '%{http_code}' -X POST "$@" -H 'Content-Type: application/json' -d '{"test":true}'; }
K="$(c $H/tuwaiqWebhook -H "X-Alrewaq-Secret: $S") $(c $H/tuwaiqWebhook -H 'X-Alrewaq-Secret: wrong') $(c $H/tuwaiqPay)"
echo; echo "CHECK $K"; [ "$K" = "200 401 401" ] && echo READY || echo "NOT READY"
echo; echo "Tuwaiq login from here:"
TW_U="$(gcloud secrets versions access latest --secret=tuwaiq-user)" TW_P="$(gcloud secrets versions access latest --secret=tuwaiq-pass)" node login-check.js
echo "Tuwaiq login from the server:"
for i in 1 2; do curl -s -m 60 -X POST $H/tuwaiqPay -H "X-Alrewaq-Secret: $S" -H 'Content-Type: application/json' -d '{}'; echo; sleep 4; done
