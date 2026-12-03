# SRI HASH Jewellers — Business Website & Owner Portal

A customer-facing jewellery business website with a private owner workspace. The current implementation uses Cloudflare Pages Functions, D1 and R2 so the site can run on a free-first Cloudflare setup without a separate paid application server.

## What is included

### Customer website
- Responsive customer website for phones, tablets and desktops.
- Dynamic business profile, contact details, hours and locations.
- Editable jewellery catalogue with categories, descriptions and owner-uploaded product images.
- Editable services and multiple service areas / locations.
- Owner-managed public gallery for approved images and short videos.
- Appointment request form with a unique reference code.
- No payment gateway or payment collection. Requests remain **Pending** until an owner contacts the customer and confirms the appointment.
- Private customer feedback inbox with ratings, comments and optional photo uploads.
- Google review link button and website click tracking.
- Basic first-party analytics: page views, approximate anonymous browser visitors, Google review-link clicks and catalogue enquiry clicks.
- First-party rate limits on public booking and feedback submissions.

### Owner portal
Open `/admin/` after deployment.
- First-time owner account setup and password-based sign-in.
- Overview of page views, approximate unique browser visitors, pending appointments and feedback.
- Appointment review, rescheduling and status updates. Confirmed time slots are protected by a database uniqueness rule.
- Add, edit, publish, hide and delete catalogue entries, gallery items, services and locations.
- Upload and manage images and short videos, then choose which approved files appear in the public gallery.
- Edit business details, contacts, map URL, opening hours, Google review link and social URLs.
- Optional future registration fields: registered legal name, trade name, GSTIN and registered business address. These fields are private by default and can be published only when the owner deliberately enables the display option.
- Customer feedback moderation and deletion.
- Google review link click totals separated from actual Google reviews.

## Technology
- Cloudflare Pages for the static website.
- Cloudflare Pages Functions for the API.
- Cloudflare D1 (SQLite) for business records, bookings, reviews metadata and analytics.
- Cloudflare R2 for product photos, gallery files and customer feedback attachments.
- Vanilla JavaScript and CSS. There is no frontend build step or dependency installation.

Firebase is not required by this architecture. Firebase Authentication and Firestore can be used on a Spark plan, but Firebase Cloud Storage now requires the Blaze billing plan. Cloudflare R2 keeps uploaded media in the same free-first platform as the API and database.

## Repository layout

```text
sri-hash-jewllers/
├── functions/
│   ├── api/[[path]].js       # API routes
│   └── _lib/                 # Auth and HTTP helpers
├── migrations/               # D1 schema migrations
├── site/
│   ├── index.html            # Customer website
│   ├── assets/               # Public styles, scripts and brand mark
│   └── admin/                # Owner portal
├── wrangler.toml
└── README.md
```

## Create the Cloudflare resources

Use the Cloudflare dashboard or Wrangler CLI. Resource creation is a one-time setup.

1. Create a D1 database named `sri-hash-jewellers`.
2. Create an R2 bucket named `sri-hash-jewellers-media`.
3. Copy the D1 database ID into `wrangler.toml`, replacing `REPLACE_WITH_D1_DATABASE_ID`.
4. Keep the R2 binding name `MEDIA` and D1 binding name `DB` unchanged, or update both the config and code consistently.
5. Apply the D1 migrations:

```bash
npx wrangler d1 migrations apply sri-hash-jewellers --remote
```

The migrations create the initial business profile, editable starter services, one Bhimavaram service-area entry and 21 **reference catalogue records**. The records are not proof of live inventory. Replace their photos and descriptions with owner-approved business content.

## Configure owner authentication

Set two separate secrets in the Cloudflare Pages project:

- `SESSION_SECRET`: a long, random secret used to sign owner sessions.
- `ADMIN_SETUP_TOKEN`: a separate one-time token used only to create the first owner account.

You can generate strong random values locally, for example:

```bash
openssl rand -base64 48
openssl rand -base64 32
```

Add each value using the Cloudflare Pages project settings or Wrangler Pages secret commands. Never put these values in HTML, JavaScript, GitHub, or a public environment variable.

After the D1 migration and secrets are configured:
1. Open `https://YOUR-SITE-DOMAIN/admin/`.
2. Select first-time owner setup.
3. Enter the one-time setup token, owner email and a strong password (minimum 12 characters).
4. The server creates the first admin account and starts a signed, HttpOnly session.
5. The setup route permanently locks after the first admin account is created. Keep your password private.

The setup token should be removed from Cloudflare after account creation. Do not share this portal or the credentials with customers.

## Cloudflare Pages deployment

Connect this GitHub repository to a Cloudflare Pages project.

- Production branch: choose the reviewed release branch when ready.
- Build command: leave empty.
- Build output directory: `site`.
- Root directory: repository root.
- Ensure the D1 and R2 bindings from `wrangler.toml` are attached to the Pages Functions runtime.
- Add the two secrets above to the Pages project.
- Deploy and test `/api/health`, the customer homepage and `/admin/`.

The active implementation branch is `feat/sri-hash-business-platform`. It is intentionally separate from `main`; test the preview deployment before promoting it to production.

## Automated validation

The GitHub Actions workflow at `.github/workflows/validate.yml` checks JavaScript syntax and applies all SQL migrations to a temporary SQLite database on pushes to `main` or `feat/**` branches and pull requests targeting `main`.

## Local development

1. Install a current Node.js LTS release.
2. Install Wrangler only when needed: `npm install --save-dev wrangler`.
3. Copy `.dev.vars.example` to `.dev.vars` and use local-only secret values.
4. Run migrations against a local D1 database.
5. Start a local Pages runtime with `npx wrangler pages dev site`.

Do not commit `.dev.vars`. Cloudflare Pages production bindings and local development bindings are separate; configure both when testing locally.

## Booking behaviour

This is an appointment-request system, not a paid booking marketplace:
- A customer submits name, phone, service, preferred date/time and an optional note.
- The database saves a unique reference and a `pending` status.
- The owner contacts the customer and confirms or declines the requested slot.
- Only confirmed appointments reserve a date/time. The database prevents two confirmed bookings for the same slot.
- No money, card number, UPI PIN or payment credentials are requested or stored.
- No SMS or email delivery integration is included. The owner can contact the customer directly from the appointment screen.

## Google reviews

The website can direct customers to the official Google review request URL supplied by the owner and count clicks made through the website. This click count is **not** a count of completed reviews.

Automatic import of the actual Google review text, ratings, reviewer details and media requires:
- A verified Google Business Profile that the owner manages.
- Google Business Profile API project access approval.
- An OAuth 2.0 client and owner-authorised Google account access.

Until those steps are completed, the owner portal clearly shows that Google review sync is not connected. Private website feedback is a separate, working feature. Never reward customers for Google reviews or filter customers so that only positive feedback is sent to Google.

## Media and privacy notes

- Product and gallery files are public once published. Upload only images and videos the business has permission to use.
- Customer feedback photos are stored as private media and can be viewed only by an authenticated owner.
- The public feedback form permits up to three photos, each up to 8 MB. The media library permits images up to 8 MB and videos up to 15 MB, up to eight files per upload.
- Analytics use an anonymous browser-session identifier. They do not identify a named visitor. Counts are approximate and can be reset when a browser session changes.
- Booking and feedback records contain customer-provided contact details. Access is restricted to the owner portal. Establish a retention and deletion policy that suits the business before collecting customer information at scale.
- Never collect payment credentials, UPI PINs or government identity documents through website forms.

## Business registration fields

The owner portal includes optional fields for registered business name, trade name, GSTIN and registered address. They are blank and not published by default. Add only verified details after the relevant registration is complete. Do not present an unregistered shop as GST-registered, and do not claim hallmark certification unless the relevant product and documentation support the claim.

## Important limits / current integration state

- The free Cloudflare tier has request, database and object-storage allowances. They are not unlimited. Monitor usage in the Cloudflare dashboard.
- Booking confirmation is manual. The website does not automatically block pending requests for the same time.
- Email/SMS/WhatsApp message sending is not automated. WhatsApp is offered as a direct contact option.
- Google review import is not connected until the owner completes API approval and OAuth setup.
- GST invoices, POS, inventory accounting, live gold-rate feed, online payments and shipping integrations are intentionally not enabled by default. They should be added only when the business confirms the real operating process and any applicable registrations.
