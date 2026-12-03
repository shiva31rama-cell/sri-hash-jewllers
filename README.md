# SRI HASH Jewellers — Business Website & Admin Platform

A responsive jewellery business website with an owner-only administration portal, catalogue management, appointment requests, customer feedback moderation, media uploads and privacy-conscious analytics.

## Current architecture

- **Cloudflare Pages** — public website and admin portal
- **Cloudflare Pages Functions** — same-origin API endpoints
- **Cloudflare D1** — business settings, catalogue, bookings, feedback and aggregate analytics
- **Cloudflare R2** — product images, videos and customer feedback attachments
- **No payment gateway** — customers request a booking; the owner confirms or reschedules it
- **No third-party runtime dependencies** — plain HTML, CSS and modern browser JavaScript

The Firebase project can remain separate for other apps. This repository uses Cloudflare's own D1/R2 services for this site's data and uploads, avoiding the need to configure multiple databases for one workflow.

## Repository layout

```text
site/
  index.html                 Public website
  styles.css                 Responsive design system
  app.js                     Public data, catalogue, booking and feedback flows
  admin/index.html           Private admin sign-in and dashboard shell
  admin/admin.js             Admin forms, catalogue, bookings, feedback and reports
  _headers                   Security and cache headers
functions/
  api/[[path]].js            JSON API and authentication
  media/[[path]].js           R2 media delivery
migrations/
  0001_init.sql              D1 schema
scripts/
  create-admin-password-hash.mjs
wrangler.toml                 Pages, D1 and R2 bindings
```

## Cloudflare setup

1. Create a D1 database named `sri-hash-jewellers-db`.
2. Create two R2 buckets: `sri-hash-jewellers-media` and `sri-hash-jewellers-media-preview`.
3. Replace the D1 IDs in `wrangler.toml` with the IDs shown in Cloudflare. Do not put API tokens or passwords in this file.
4. Apply the migration:
   ```bash
   npx wrangler d1 migrations apply sri-hash-jewellers-db --remote
   ```
5. Generate a long admin password hash:
   ```bash
   node scripts/create-admin-password-hash.mjs "YOUR-UNIQUE-LONG-PASSWORD"
   ```
6. In Cloudflare Pages → project → Settings → Variables and Secrets, add:
   - `ADMIN_PASSWORD_HASH` — the generated PBKDF2 string
   - `ADMIN_SESSION_SECRET` — a fresh random secret (at least 32 random bytes, represented as text)
7. Connect the GitHub repository to Cloudflare Pages. Build command: **none**. Output directory: **site**. Use the `feature/business-platform-v1` branch for preview first.
8. Bind the D1 database as `DB` and the R2 bucket as `MEDIA` in the Pages project settings (or keep the bindings in Wrangler configuration if deploying through Wrangler).

For local development, copy `.dev.vars.example` to `.dev.vars`, fill in the secrets, and run the Pages dev server with D1/R2 bindings. Never commit `.dev.vars`.

## Admin access

Open `/admin/` and sign in with the password configured above. The admin session uses an HttpOnly, Secure, SameSite=Strict cookie signed by HMAC. Password verification uses PBKDF2-SHA-256. Login attempts are throttled in D1.

The admin can update:
- Brand, contact details, service area, operating hours and map query
- Optional registered business name, GSTIN and postal PIN code
- Social profile links and Google review URL
- Products/design catalogue (add, edit, archive/delete, image/video upload)
- Services and service locations
- Booking requests and their status/owner notes
- Customer website feedback and publication state
- Analytics and catalogue performance reports

Business identifiers are hidden from the public website unless the owner explicitly enables their display. Do not invent GSTIN, legal names, registration numbers or premises addresses.

## Booking model

A booking is a **request**, not an instant confirmed reservation. The customer submits a preferred date and time; the owner reviews it and marks it confirmed, declined or asks for a new time. No payment is taken and no payment is implied. Customers receive a reference code to quote when contacting the business.

## Reviews

The public Google Reviews button links to the URL configured by the owner. Website feedback is stored separately and remains private until an administrator publishes it. Google does not provide a verified reviewer's phone number or guaranteed real-world identity. The official Business Profile reviews API requires an eligible, verified location and OAuth authorization; the integration can be added after the business profile is verified and access is approved.

## Analytics and privacy

The site records aggregate daily counts for page views, product views, WhatsApp clicks, booking activity, Google review clicks, map clicks and catalogue filters. It does not save raw IP addresses or cross-site tracking identifiers. Booking and feedback forms collect only what is needed to respond to the customer. Add a business privacy notice and obtain consent before publishing any customer feedback or images.

## Important release checklist

- Confirm official shop address, map pin and opening hours.
- Confirm phone, email, and official social profile links.
- Upload owner-approved product images and videos.
- Confirm the services the business actually provides.
- Configure the Google review link only after locating the correct Business Profile.
- Test mobile layouts, forms, admin sign-in, uploads and booking status updates.
- Configure production D1 and R2 bindings before promoting the preview branch.
