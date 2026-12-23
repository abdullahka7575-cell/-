// يتأكد من بيانات الدخول إلى طويق باي بدون طباعتها
const u = process.env.TW_U, base = process.env.TUWAIQ_BASE || 'https://onboarding-prod.tuwaiqpay.com.sa';
fetch(base + '/api/v1/auth/authenticate', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Language': 'ar' }, body: JSON.stringify({ username: u, userNameType: u.includes('@') ? 'EMAIL' : 'MOBILE', password: process.env.TW_P }) })
  .then(async r => { const d = await r.json().catch(() => ({})); if (r.ok && d.data && d.data.access_token) { console.log('LOGIN OK'); process.exit(0); } const why = [d.errorCode, d.message, d.error, ...(Array.isArray(d.errors) ? d.errors : [])].filter(Boolean).map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' | ').slice(0, 400);
    console.log('LOGIN FAILED', r.status, why || 'no reason given', r.ok ? 'fields: ' + Object.keys(d.data || d).join(',') : '', 'ref:', r.headers.get('x-correlation-id') || '-'); process.exit(1); })
  .catch(e => { console.log('LOGIN FAILED', e.message); process.exit(1); });
