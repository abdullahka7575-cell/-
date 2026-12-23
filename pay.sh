# ينزّل آخر نسخة من ملفات خادم الدفع ويشغّل الإعداد. نأخذها برقم النسخة لأن الرابط العادي قد يعطي نسخة محفوظة قديمة
V=$(git ls-remote https://github.com/abdullahka7575-cell/-.git refs/heads/claude/tuwaiq-webhook | cut -f1)
[ ${#V} = 40 ] || { echo "DOWNLOAD FAILED"; exit 1; }
U=https://raw.githubusercontent.com/abdullahka7575-cell/-/$V/tuwaiq
mkdir -p ~/tuwaiq && cd ~/tuwaiq || exit 1
for f in index.js package.json login-check.js relay.sh key.py check.sh go.sh; do curl -fsSL "$U/$f" -o $f || { echo "DOWNLOAD FAILED"; exit 1; }; done
echo "Version ${V:0:7}"
[ "$1" = check ] && { bash check.sh $2; exit; }
bash go.sh "$@"
