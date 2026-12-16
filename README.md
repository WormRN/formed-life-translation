# formed.bible — FLT public review site

This `site` branch holds only the formed.bible website. Translation work lives on `main`; nothing here is engine state.

- `public/` — static site served by Cloudflare Pages (project `formed-bible`, production branch `site`).
  - `public/assets/data/*.js` — draft text, notes and editorial-log excerpts for each open book (built from the Master Working Drafts; Greek from SBLGNT, CC BY 4.0).
  - `public/assets/js/books.js` — translation order and which chapters are open. Update it to open a new book or chapter.
- `functions/_middleware.js` — private-preview gate (remove before public launch).
- `functions/api/review.js` — `POST /api/review` (suggestions, "I got stuck here" taps, general notes) into D1 (`DB` → `formed-bible-reviews`).
- `db/schema.sql` — D1 schema (applied).

Pushing to this branch redeploys the site automatically.
