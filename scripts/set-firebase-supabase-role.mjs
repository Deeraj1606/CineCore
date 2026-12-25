/**
 * One-time helper to attach the Supabase-required custom claim
 *   { role: 'authenticated' }
 * to ALL existing Firebase Auth users in your Firebase project.
 *
 * New users get this claim automatically once `functions/index.js` is deployed.
 *
 * Usage (PowerShell):
 *   $env:GOOGLE_APPLICATION_CREDENTIALS="C:\path\to\service-account.json"
 *   node scripts/set-firebase-supabase-role.mjs
 *
 * Security: NEVER commit a service account JSON file to this repository.
 */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { initializeApp, applicationDefault } = require('../functions/node_modules/firebase-admin/app');
const { getAuth } = require('../functions/node_modules/firebase-admin/auth');

const projectId = process.env.FIREBASE_PROJECT_ID;
if (!projectId) {
  throw new Error('Set FIREBASE_PROJECT_ID environment variable before running this script.');
}

initializeApp({
  credential: applicationDefault(),
  projectId,
});

async function run() {
  const auth = getAuth();
  let nextPageToken;
  let updated = 0;

  do {
    const page = await auth.listUsers(1000, nextPageToken);
    nextPageToken = page.pageToken;

    for (const userRecord of page.users) {
      const existing = userRecord.customClaims || {};
      if (existing.role === 'authenticated') {
        console.log(`SKIP  ${userRecord.uid} (${userRecord.email || 'no email'}) — already authenticated`);
        continue;
      }
      await auth.setCustomUserClaims(userRecord.uid, {
        ...existing,
        role: 'authenticated',
      });
      updated += 1;
      console.log(`SET   ${userRecord.uid} (${userRecord.email || 'no email'}) -> role: 'authenticated'`);
    }
  } while (nextPageToken);

  console.log(`\nDone. Updated ${updated} Firebase user(s). Users must sign out and back in (or call getIdToken(true)) to refresh their JWT.`);
}

run().catch((err) => {
  console.error('Failed:', err);
  process.exit(1);
});
