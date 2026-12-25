<div align="center">
  <img src="public/cinecore-logo.png" alt="CineCore Logo" width="88" height="88" />
  <h1>CineCore</h1>
  <p><strong>From first spark to final call sheet.</strong></p>
  <p>
    An open-source, interconnected filmmaking studio uniting screenwriting, pre-writing story flow, dynamic relationship mapping, documents synced with Google Drive, and end-to-end production management.
  </p>
  <p>
    <a href="https://cinecoreapp.netlify.app">Live App</a> ·
    <a href="https://cinecoreapp.netlify.app/privacy.html">Privacy Policy</a> ·
    <a href="https://cinecoreapp.netlify.app/terms.html">Terms of Service</a>
  </p>
</div>

---

## Core Architecture

CineCore is designed to run cleanly on **free-tier** cloud services with strict owner isolation:

| Layer | Technology | Responsibility |
|---|---|---|
| **Frontend** | React 19, TypeScript, Vite, Tailwind v4, Zustand | Keyboard-first editors, visual hubs, 12 full themes, offline-first IndexedDB cache |
| **Authentication** | Firebase Auth (Google Sign-In + Email/Password) | Identity (`user.uid`) and scoped `drive.file` OAuth token (held in memory only) |
| **Primary Storage & DB** | Supabase Postgres + Private Storage + Edge Function (`cinecore-sync`) | Owner-scoped projects, drafts, doc links, and private media uploads (`cinecore-media`) verified via RS256 Google JWKS |
| **Live Documents** | Google Drive & Google Docs API (`drive.file` scope) | Automated two-way sync strictly inside **`CineCore Studio / <Project>`** with deletion propagation |
| **Optional AI** | Google Gemini API (`@google/genai`, `gemini-3.5-flash-lite`) | Bring-your-own free Google AI Studio key gated by a prototype cost-guard PIN (`0303`) |

---

## Studio Workspaces (5 Stages · 30+ Tools)

- **Write:** Keyboard-first Screenplay Studio (`Tab` cycling, caret-tracking autocomplete, color-coded openable drafts, Acts, Fountain import/export), Rich Documents + live Google Docs embed with sizing controls, **Pre-Writing Story Flow** (inline Setting/Want/Conflict/Side Quest/Fight/Result/Conclusion cards with `Other` manual entries and multi-conflict support), AV Scripts, Characters, Character Arcs, Story Beats & Prose.
- **Breakdown:** Color-coded Script Breakdowns, Stripboards, Reports & DOOD, Printable Actor Sides, Elements & Props Custody, Continuity Log.
- **Visualize:** Shot Lists, Storyboards (sketch + Supabase uploads), Lookbooks & Pitch View, **Dynamic Links Board** (draggable graph linking Characters, Act 1–3, Scenes, Story Flow & custom color lines like Red for Love), Nexus Graph & Universal Filter, Pacing Analytics, and 12-Theme Color Palette Studio.
- **Plan:** Project Contacts, Production Calendars, Private Media Library, Cast & Actors, Crew & Departments, Web Series Episodes.
- **Shoot:** Call Sheets & Shoot Days, Locations & Permits, Live Aggregated Budget, Tasks & Draft Vault (diff viewer + JSON/CSV exports).
- **AI Studio (Optional):** Scene Auto-Breakdown, Script Doctor, Dialogue Polish, Story Flow AI, and Dynamic Link Suggester using free-tier Gemini keys.

---

## Local Development

```bash
npm install
cp .env.example .env.local
# Fill in VITE_SUPABASE_* and VITE_FIREBASE_* values
npm run dev
```

Run checks:

```bash
npm run lint     # oxlint
npm test         # Node built-in test runner (20 tests)
npm run build    # TypeScript check + Vite production build
```

---

## Security & Privacy Notes

- **Never commit `.env.local` or service-account keys.**
- Google Drive OAuth access tokens remain strictly in memory — never written to `localStorage` or IndexedDB.
- Supabase `cinecore-sync` verifies RS256 Firebase ID tokens via JWKS and scopes every Postgres row and Storage path strictly to `uid`.
- For public production deployments, proxy Gemini API calls through a backend / Edge Function rather than entering API keys in the browser.

---

## Community & License

- [Contributing Guide](CONTRIBUTING.md)
- [Security Policy](SECURITY.md)
- [Code of Conduct](CODE_OF_CONDUCT.md)

Released under the [MIT License](LICENSE).
