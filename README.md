# formed.bible — FLT public review site

This `site` branch holds only the formed.bible website. Translation work lives on `main`; nothing here is engine state.

- `public/` — static site served by Cloudflare Pages (project `formed-bible`, production branch `site`).
- `functions/api/review.js` — Pages Function for `POST /api/review`, writing to D1 (binding `DB`, database `formed-bible-reviews`).
- `db/schema.sql` — D1 schema (already applied).
- Draft text: `public/assets/js/data-philemon.js` (text version `philemon-v0.5.1`, from the Philemon master working draft locked 2026-12-06). Greek: SBLGNT, CC BY 4.0.

Pushing to this branch redeploys the site automatically.
