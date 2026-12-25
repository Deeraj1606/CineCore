# Security Policy

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.
Instead, use **GitHub Private Vulnerability Reporting** (Security tab → Advisories) on this repository with:

- A description of the issue and steps to reproduce
- Any affected endpoint, component, or rule file
- Suggested remediation (if known)

We will acknowledge reports as quickly as possible and coordinate a fix before public disclosure.

## Security Architecture Notes

- Firebase Authentication handles user identity; short-lived Google Drive OAuth tokens are kept strictly in browser memory (never persisted to `localStorage` or IndexedDB).
- The `cinecore-sync` Supabase Edge Function verifies RS256 Firebase ID tokens directly against Google's JWKS keys and isolates every database query and Storage path to the verified `uid`.
- Optional AI Studio tools use a client-side SHA-256-hashed access PIN (stored as a salted digest, never plaintext) and session-scoped bring-your-own API keys. For high-security multi-tenant AI billing, proxy AI requests through a server-side Edge Function.
