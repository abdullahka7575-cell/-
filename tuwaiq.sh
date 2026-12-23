mkdir -p ~/tuwaiq && cd ~/tuwaiq && cat > index.js <<'JS'
const crypto = require('crypto'), admin = require('firebase-admin');
admin.initializeApp({ databaseURL: 'https://alrewaq-alennaby-default-rtdb.asia-southeast1.firebasedatabase.app' });
const sha = s => crypto.createHash('sha256').update(s).digest();
exports.tuwaiqWebhook = async (req, res) => {
  if (req.method !== 'POST') return res.status(200).send('ok');
  const want = (process.env.WEBHOOK_SECRET || '').trim(), got = String(req.get('X-Alrewaq-Secret') || '').trim();
  if (want.length < 20 || !crypto.timingSafeEqual(sha(want), sha(got))) return res.status(401).send('unauthorized');
  const raw = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body || {});
  if (raw.length > 50000) return res.status(413).send('too large');
  try {
    await admin.database().ref('paymentEvents/' + sha(raw).toString('hex').slice(0, 32)).update({ at: admin.database.ServerValue.TIMESTAMP, raw });
    return res.status(200).json({ ok: true });
  } catch (e) { console.error(e.message); return res.status(500).send('retry'); }
};
JS
echo '{"main":"index.js","dependencies":{"firebase-admin":"^13.0.0"}}' > package.json
cat > go.sh <<'SH'
P=alrewaq-alennaby; R=asia-southeast1; U=https://$R-$P.cloudfunctions.net/tuwaiqWebhook
gcloud config set project $P -q
gcloud services enable cloudfunctions.googleapis.com run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com || exit 1
SA=$(gcloud projects describe $P --format='value(projectNumber)')-compute@developer.gserviceaccount.com
gcloud secrets describe tuwaiq-webhook >/dev/null 2>&1 || openssl rand -hex 24 | tr -d '\n' | gcloud secrets create tuwaiq-webhook --data-file=- || exit 1
gcloud secrets add-iam-policy-binding tuwaiq-webhook --member=serviceAccount:$SA --role=roles/secretmanager.secretAccessor >/dev/null || exit 1
for r in roles/cloudbuild.builds.builder roles/firebasedatabase.admin; do gcloud projects add-iam-policy-binding $P --member=serviceAccount:$SA --role=$r --condition=None >/dev/null || exit 1; done
sleep 30
D="gcloud functions deploy tuwaiqWebhook --gen2 --region=$R --runtime=nodejs22 --source=. --entry-point=tuwaiqWebhook --trigger-http --allow-unauthenticated --max-instances=3 --set-secrets=WEBHOOK_SECRET=tuwaiq-webhook:latest -q"
$D || { sleep 45; $D; } || { echo "FAILED"; exit 1; }
S=$(gcloud secrets versions access latest --secret=tuwaiq-webhook)
t() { curl -s -o /dev/null -w '%{http_code}' -X POST "$U" -H 'Content-Type: application/json' -H "X-Alrewaq-Secret: $1" -d '{"test":true}'; }
A=$(t "$S"); B=$(t wrong); echo; echo "CHECK $A $B"
[ "$A $B" = "200 401" ] && echo "READY" || echo "NOT READY"
echo "URL: $U"; echo "SECRET (do not share): $S"
SH
bash go.sh
