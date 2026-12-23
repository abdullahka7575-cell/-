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
if [ "$1" = saudi ]; then
  read -r -p "Saudi server IP: " IP; IP=$(printf %s "$IP" | tr -d ' ')
  [[ $IP =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]] || { echo "NOT AN IP"; exit 1; }
  open() { timeout 12 bash -c "exec 3<>/dev/tcp/$IP/$1" 2>/dev/null; }
  open 22 || { echo "PORT 22 CLOSED"; exit 1; }
  O="-o StrictHostKeyChecking=accept-new -o ConnectTimeout=20"; W="root@$IP bash -s"
  # ملف المفتاح الخاص إذا رُفع إلى Cloud Shell (أحدث ملف)
  F=$(find "$HOME" -maxdepth 1 -type f -size -2000k -printf '%T@ %p\n' 2>/dev/null | sort -rn | cut -d' ' -f2- | while IFS= read -r f; do grep -q -e '-----BEGIN .*PRIVATE KEY-----' "$f" && { printf %s "$f"; break; }; done)
  if [ -n "$F" ]; then
    KF="$HOME/.ssh/pay-server.key"; mkdir -p -m 700 "$HOME/.ssh"; (umask 077; python3 key.py "$F" >"$KF.new" && mv -f "$KF.new" "$KF") && ssh-keygen -y -P '' -f "$KF" >/dev/null 2>&1 || { echo "KEY FILE DAMAGED"; exit 1; }
    O="$O -i $KF -o IdentitiesOnly=yes -o BatchMode=yes"; W=""
    for u in ubuntu root; do
      [ "$(ssh -n $O $u@$IP 'sudo -n id -u' 2>ssh.log | tail -1)" = 0 ] && { W="$u@$IP sudo -n bash -s"; break; }
    done
    [ -n "$W" ] || { echo "KEY NOT ACCEPTED"; tail -3 ssh.log; exit 1; }
    echo "Key accepted"
  else
    echo "No key file found. Type the server password (hidden while typing):"
  fi
  K=$(openssl rand -hex 24)
  { echo "KEY=$K"; cat relay.sh; } | ssh $O $W || { echo "SAUDI SERVER FAILED"; exit 1; }
  open 8443 || { echo "PORT 8443 CLOSED"; exit 1; }
  printf %s "$IP:8443:$K" | put tuwaiq-relay || { echo FAILED; exit 1; }
  sleep 15
fi
RELAY=""; gcloud secrets describe tuwaiq-relay >/dev/null 2>&1 && RELAY=",RELAY=tuwaiq-relay:latest"
NET=pay-net; SUB=pay-subnet; RT=pay-router; NAT=pay-nat; IPN=pay-ip
have() { gcloud compute "$@" >/dev/null 2>&1; }
make_ip() { # عنوان خروج ثابت لخادم الدفع فقط، في شبكة مستقلة
  gcloud services enable compute.googleapis.com -q &&
  { have networks describe $NET || gcloud compute networks create $NET --subnet-mode=custom -q; } &&
  { have networks subnets describe $SUB --region=$R || gcloud compute networks subnets create $SUB --network=$NET --region=$R --range=10.8.0.0/26 --enable-private-ip-google-access -q; } &&
  { have addresses describe $IPN --region=$R || gcloud compute addresses create $IPN --region=$R -q; } &&
  { have routers describe $RT --region=$R || gcloud compute routers create $RT --network=$NET --region=$R -q; } &&
  { have routers nats describe $NAT --router=$RT --region=$R || gcloud compute routers nats create $NAT --router=$RT --region=$R --nat-custom-subnet-ip-ranges=$SUB --nat-external-ip-pool=$IPN -q; }
}
if [ "$1" = ip ]; then
  echo "Creating the fixed IP..."; make_ip >ip.log 2>&1 || { echo "FIXED IP FAILED"; tail -15 ip.log; exit 1; }
fi
VPC=""; FIXED=$(gcloud compute addresses describe $IPN --region=$R --format='value(address)' 2>/dev/null </dev/null)
[ -n "$FIXED" ] && VPC="--network=$NET --subnet=$SUB --direct-vpc-egress=all"
dep() { # name secrets
  local D="gcloud functions deploy $1 --gen2 --region=$R --runtime=nodejs22 --source=. --entry-point=$1 --trigger-http --allow-unauthenticated --memory=512Mi --cpu=1 --concurrency=20 --max-instances=5 --set-secrets=$2 $3 -q"
  $D >$1.log 2>&1 || { sleep 30; $D >$1.log 2>&1; } || { echo "$1 FAILED"; tail -15 $1.log; return 1; }
  echo "$1 deployed"
}
echo "Deploying, please wait a few minutes..."
dep tuwaiqWebhook WEBHOOK_SECRET=tuwaiq-webhook:latest & A=$!
dep tuwaiqPay TUWAIQ_USER=tuwaiq-user:latest,TUWAIQ_PASS=tuwaiq-pass:latest,WEBHOOK_SECRET=tuwaiq-webhook:latest$RELAY "$VPC" & B=$!
wait $A; X=$?; wait $B; Y=$?; [ $X$Y = 00 ] || { echo "NOT READY"; exit 1; }
S=$(gcloud secrets versions access latest --secret=tuwaiq-webhook)
c() { curl -s -o /dev/null -w '%{http_code}' -X POST "$@" -H 'Content-Type: application/json' -d '{"test":true}'; }
K="$(c $H/tuwaiqWebhook -H "X-Alrewaq-Secret: $S") $(c $H/tuwaiqWebhook -H 'X-Alrewaq-Secret: wrong') $(c $H/tuwaiqPay)"
echo; echo "CHECK $K"; [ "$K" = "200 401 401" ] && echo READY || echo "NOT READY"
echo; [ -n "$FIXED" ] && echo "YOUR FIXED IP: $FIXED"
echo "Tuwaiq login from the server:"
curl -s -m 60 -X POST $H/tuwaiqPay -H "X-Alrewaq-Secret: $S" -H 'Content-Type: application/json' -d '{}'; echo
echo "Saved payments check:"
curl -s -m 60 -X POST $H/tuwaiqWebhook -H "X-Alrewaq-Secret: $S" -H 'Content-Type: application/json' -d '{"replay":true}'; echo
