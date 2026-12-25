# Contributing to CineCore

Thank you for contributing to **CineCore** — an open-source filmmaking, screenwriting, and production management studio.

## Getting Started

1. Fork the repository and create a branch from `main`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env.local` and supply your own Firebase and Supabase keys (never commit `.env.local`).
4. Start the development server:
   ```bash
   npm run dev
   ```

## Quality Checks

Before opening a pull request, please ensure all checks pass:

```bash
npm run lint     # oxlint (0 warnings, 0 errors)
npm test         # Node built-in unit test suite
npm run build    # TypeScript check + Vite production build
```

## Guidelines

- Keep UI changes accessible (keyboard navigation, focus rings, sufficient contrast across both Daylight and Darkroom themes).
- Keep Supabase Edge Function (`supabase/functions/cinecore-sync/index.ts`) strictly owner-scoped via verified Firebase RS256 JWKS tokens.
- Never commit API keys, `.env.local`, service-account JSONs, or personal OAuth tokens.
- Keep pull requests focused and include a clear summary of changes.
