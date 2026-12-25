# ينزّل ملفات خادم الإشعارات من نفس نسخة هذا الملف ويشغّل الإعداد
V=$1; [ ${#V} = 40 ] || { echo "WRONG COMMAND"; exit 1; }
U=https://raw.githubusercontent.com/abdullahka7575-cell/-/$V/push
mkdir -p ~/alrewaq-push && cd ~/alrewaq-push || exit 1
for f in index.js package.json go.sh; do curl -fsSL "$U/$f" -o $f || { echo "DOWNLOAD FAILED"; exit 1; }; done
echo "Version ${V:0:7}"; bash go.sh
