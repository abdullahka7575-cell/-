# يستخرج المفتاح الخاص الصافي من الملف حتى لو حفظه المتصفح داخل صفحة
import html, re, sys, textwrap
t = open(sys.argv[1], encoding='utf-8', errors='ignore').read()
m = re.search(r'-----BEGIN ([A-Z ]*PRIVATE KEY)-----(.*?)-----END \1-----', t, re.S)
if not m: sys.exit(1)
b = re.sub(r'\s+', '', html.unescape(re.sub(r'<[^>]*>', '', m[2])).replace('\\n', '').replace('\\r', ''))
print(f'-----BEGIN {m[1]}-----', *textwrap.wrap(b, 64), f'-----END {m[1]}-----', sep='\n')
