/**
 * CineCore E2E Production Smoke Suite
 * Runs with Node's built-in fetch (no browser install required):
 *   node tests/e2e-smoke.mjs [BASE_URL]
 * Defaults to https://cinecoreapp.netlify.app
 */
const BASE = (process.argv[2] || 'https://cinecoreapp.netlify.app').replace(/\/$/, '');

const checks = [
  { path: '/', status: 200, mustContain: ['CineCore', 'cinecore_ui_prefs_v1', 'manifest.webmanifest'] },
  { path: '/privacy.html', status: 200, mustContain: ['Privacy Policy', 'cinecore-mark.png'] },
  { path: '/terms.html', status: 200, mustContain: ['Terms of Service', 'cinecore-mark.png'] },
  { path: '/security.html', status: 200, mustContain: ['Security', 'cinecore-mark.png'] },
  { path: '/offline.html', status: 200, mustContain: ['Signal lost', 'NO SIGNAL'] },
  { path: '/sw.js', status: 200, mustContain: ['cinecore-shell-v1', '/offline.html'] },
  { path: '/manifest.webmanifest', status: 200, mustContain: ['"name"', 'CineCore'] },
  { path: '/favicon.ico', status: 200, mustContain: [] },
  { path: '/favicon.png', status: 200, mustContain: [] },
  { path: '/cinecore-mark.png', status: 200, mustContain: [] },
  { path: '/cinecore-wordmark.png', status: 200, mustContain: [] },
  { path: '/nonexistent-smoke-route-check', status: 404, mustContain: ['Scene not found', 'cinecore-mark.png'] },
];

let failed = 0;
for (const c of checks) {
  const res = await fetch(`${BASE}${c.path}`);
  const okStatus = res.status === c.status;
  const text = c.mustContain.length > 0 ? await res.text() : '';
  const missing = c.mustContain.filter((s) => !text.includes(s));
  if (!okStatus || missing.length > 0) {
    failed++;
    console.error(`FAIL ${c.path}: status=${res.status} (expected ${c.status}) missing=${JSON.stringify(missing)}`);
  } else {
    console.log(`PASS ${c.path} [${res.status}]`);
  }
}

// Verify security headers on root
const root = await fetch(`${BASE}/`);
for (const hdr of ['x-frame-options', 'x-content-type-options', 'strict-transport-security', 'content-security-policy']) {
  if (!root.headers.get(hdr)) {
    failed++;
    console.error(`FAIL missing security header: ${hdr}`);
  } else {
    console.log(`PASS header ${hdr}`);
  }
}

if (failed > 0) {
  console.error(`\nSmoke suite failed with ${failed} error(s).`);
  process.exit(1);
}
console.log(`\nALL ${checks.length + 4} E2E smoke checks PASSED on ${BASE}`);
