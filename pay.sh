# ينزّل ملفات خادم الدفع ويشغّل الإعداد
U=https://raw.githubusercontent.com/abdullahka7575-cell/-/claude/tuwaiq-webhook/tuwaiq
mkdir -p ~/tuwaiq && cd ~/tuwaiq || exit 1
for f in index.js package.json login-check.js relay.sh key.py go.sh; do curl -fsSL "$U/$f?$(date +%s)" -o $f || { echo "DOWNLOAD FAILED"; exit 1; }; done
bash go.sh "$@"
