// يتأكد من بيانات الدخول إلى طويق باي بدون طباعتها
const u = process.env.TW_U, base = process.env.TUWAIQ_BASE || 'https://onboarding-prod.tuwaiqpay.com.sa';
fetch(base + '/api/v1/auth/authenticate', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Language': 'ar' }, body: JSON.stringify({ username: u, userNameType: u.includes('@') ? 'EMAIL' : 'MOBILE', password: process.env.TW_P }) })
  .then(async r => { const d = await r.json().catch(() => ({})); if (r.ok && d.data && d.data.access_token) { console.log('LOGIN OK'); process.exit(0); } console.log('LOGIN FAILED', r.status, String(d.message || '').slice(0, 200)); process.exit(1); })
  .catch(e => { console.log('LOGIN FAILED', e.message); process.exit(1); });
