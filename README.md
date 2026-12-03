# SRI HASH Jewellers — Business Website & Owner Portal

A customer-facing jewellery business website with a private owner workspace. The current implementation uses Cloudflare Pages Functions, D1 and R2 so the site can run on a free-first Cloudflare setup without a separate paid application server.

## What is included

### Customer website
- Responsive customer website for phones, tablets and desktops.
- Dynamic business profile, contact details, hours and locations.
- Editable jewellery catalogue with categories, descriptions and owner-uploaded product images.
- Editable services and multiple service areas / locations.
- Owner-managed public gallery for approved images and short videos.
- Customer-facing information is organised into clear collection, gold guidance, services, appointment and contact areas with responsive navigation and accessible controls.
- Appointment request form with a unique reference code.
- No payment gateway or payment collection. Requests remain **Pending** until an owner contacts the customer and confirms the appointment.
- Private customer feedback inbox with ratings, comments and optional photo uploads.
- Google review link button and website click tracking.
- Basic first-party analytics: page views, opt-in browser sessions (not verified people), Google review-link clicks and catalogue enquiry clicks.
- First-party rate limits on public booking and feedback submissions.

### Owner portal
Open `/admin/` after deployment.
- First-time owner account setup and password-based sign-in.
- Overview of page views, opt-in browser sessions (not verified people), pending appointments and feedback.
- Appointment review, rescheduling and status updates. Confirmed time slots are protected by a database uniqueness rule.
- Add, edit, publish, hide and delete catalogue entries, gallery items, services and locations.
- Upload and manage images and short videos, then choose which approved files appear in the public gallery.
- Edit business details, contacts, map URL, opening hours, Google review link and social URLs.
- Optional registered business fields: legal name, trade name, GSTIN, registered address and state. GST tax-invoice creation stays locked until the owner confirms the registration and required invoice particulars. These fields are private by default and can be published only when the owner deliberately enables the display option.
- Customer feedback moderation and deletion.
- Google review link clicks and, after OAuth/API setup, actual imported Google reviews and review media.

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

The migrations create the initial business profile, editable starter services, one Bhimavaram service-area entry, 21 **reference catalogue records**, gold billing tables and the private multi-photo bill relation in migration 0005. The records are not proof of live inventory. Replace their photos and descriptions with owner-approved business content.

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

The public website can direct customers to the official Google review request URL supplied by the owner and count clicks made through this website. A click is **not** proof that a review was submitted.

The owner portal includes an optional **Sync Google reviews** action. When configured, it imports the public reviewer display name (or anonymous status), rating, comment, public profile photo URL, public review media metadata and business reply into the private admin view. Google does not provide reviewer phone numbers or private contact details. Anonymous reviewers remain anonymous.

To connect it, the owner must:
1. Manage a **verified** Google Business Profile location.
2. Obtain Google Business Profile API project access approval and enable the relevant Business Profile API.
3. Create an OAuth 2.0 client and obtain owner-authorised refresh-token access with the `https://www.googleapis.com/auth/business.manage` scope.
4. Add these as encrypted Cloudflare Pages environment secrets (never commit them or paste them into a chat):
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `GOOGLE_REFRESH_TOKEN`
   - `GOOGLE_ACCOUNT_ID`
   - `GOOGLE_LOCATION_ID`
5. Open Admin → Google reviews → **Sync Google reviews**.

The API only returns reviews for a verified location. The current sync action imports up to 200 reviews per run and can be run again for additional pages. If approval or credentials are missing, the portal shows an explicit disconnected state; it does not invent ratings or reviewer data. Private website feedback is stored separately. Never reward customers for Google reviews or filter customers so that only positive feedback is sent to Google.

## Media and privacy notes

- Product and gallery files are public once published. Upload only images and videos the business has permission to use.
- Customer feedback photos are stored as private media and can be viewed only by an authenticated owner.
- The public feedback form permits up to three photos, each up to 8 MB. The media library permits images up to 8 MB and videos up to 15 MB, up to eight files per upload.
- Analytics are optional and are recorded only after visitor consent. Totals use a pseudonymous browser-session identifier, not a verified person or identity. Counts are approximate and can reset when a browser session changes.
- Booking and feedback records contain customer-provided contact details. Access is restricted to the owner portal. Establish a retention and deletion policy that suits the business before collecting customer information at scale.
- Never collect payment credentials, UPI PINs or government identity documents through website forms.

## Business registration fields

The owner portal includes optional fields for registered business name, trade name, GSTIN and registered address. They are blank and not published by default. Add only verified details after the relevant registration is complete. Do not present an unregistered shop as GST-registered, and do not claim hallmark certification unless the relevant product and documentation support the claim.

## Gold Desk and transparent valuation

The owner portal now includes a private **Gold desk**. It is not shown on the customer navigation. Owners can create non-tax estimates, attach private item photos, review the calculation breakdown, save bill snapshots, export a CSV and print/save the estimate as PDF.

### Indian Standard references

The public quality guide identifies the following BIS references by scope:
- **IS 1417:2016** — gold and gold alloys in jewellery/artefacts: fineness and marking.
- **IS 1418:2009** — gold-content determination by cupellation / Fire Assay.
- **IS 15820:2024** — general requirements for Assaying and Hallmarking Centres; it supersedes IS 15820:2009.
- **IS 17278:2019** — refined gold and silver bars for good delivery. This is a bullion reference, not a retail jewellery hallmarking grade.

These are standards for different parts of the jewellery and assay ecosystem. They are not four competing billing formulas, and listing them does not certify this business, its jewellery or its testing equipment.

### Purity and rate basis

The calculator accepts Touch, fineness in parts per thousand, and supported carat grades. 85 Touch and 87 Touch are supported as custom calculation inputs; they are not represented as BIS hallmark grades. For the commonly used grades, the calculator uses these fineness references: 14K/585, 18K/750, 20K/833, 22K/916, 23K/958, 24KS/995 and 24KF/999.

Two rate bases are supported:
- `24k999`: the rate entered is the 24K/999 reference rate; the calculator applies the selected fineness factor once.
- `selected_purity`: the rate entered already corresponds to the selected purity; no second purity adjustment is applied.

The value calculation starts with net gold weight (gross weight less non-gold components). Wastage can be represented as additional gold weight or as a percentage of the base gold value. Making charges can be per net gram, a percentage of gold plus wastage, or a fixed amount. Stone charges, other charges, hallmarking charges and discounts are itemised separately.

### Customer estimator and published rate

The public website includes an optional gold-value estimator. The owner can manually publish a 24K/999 reference rate and the date it was last checked. This is not a live market feed. Customers can also enter their own reference rate and assumptions. The estimator excludes stone value, tax, hallmarking fees, other charges and discounts unless the page explicitly adds them.

### Ten comparison profiles

The owner portal displays ten common pricing approaches to help explain how shops may build a quotation. These are comparison profiles, **not ten official BIS billing formulas**. There is no valid way to guarantee that different shops will produce the same final price if they use different gold rates, net weights, purity readings, wastage, making charges, stone values, discounts or tax treatment. Comparisons are meaningful only when those inputs are the same.

### GST and invoice boundary

The business profile includes optional GST registration fields. GST invoice creation is blocked unless the owner confirms registration and enters a structurally valid GSTIN, registered legal name, registered address, state and state code. The owner must also enter the recipient / supply particulars and an HSN code confirmed for the actual item.

The code uses 3% GST on the total taxable jewellery transaction value and separates intra-state CGST/SGST from inter-state IGST. This is a software implementation rule, not a substitute for classifying the actual goods/supply or checking the current applicable law. Confirm HSN, tax treatment, invoice particulars and accounting treatment with the business's tax adviser before issuing a tax invoice. Until the registration fields are completed, the system creates a clearly labelled **non-tax estimate**, not a GST invoice.

Bill numbers use separate financial-year series for estimates and tax invoices. Issued records are retained; an owner can mark a record VOID rather than silently deleting it. The saved bill is recalculated on the server, not trusted from client-side totals.

### Purity testing and customer safety

- A website calculation is not a purity test, assay report, hallmark or certificate.
- A BIS hallmark and HUID should be checked on the actual jewellery item. HUID verification is available through the BIS Care App.
- XRF is a non-destructive surface screening method; a surface result may not represent the complete article.
- Fire Assay / cupellation is a destructive sampling method and should be arranged through an appropriate recognised testing centre.
- Do not attempt chemical or destructive purity tests at home. Use suitable weighing equipment and request a detailed invoice showing gross weight, non-gold deductions, net gold weight, purity, rate basis and each charge.
- Only enter HUID after checking the physical hallmark. The owner-entered HUID field does not verify a hallmark.

### Automated calculation tests

Run the gold calculation tests locally:

```bash
node --test scripts/gold-calculation.test.mjs
```

The GitHub Actions workflow runs these tests, checks the new JS modules and applies all D1 migrations to a temporary SQLite database.

## Important limits / current integration state

- The free Cloudflare tier has request, database and object-storage allowances. They are not unlimited. Monitor usage in the Cloudflare dashboard.
- Booking confirmation is manual. The website does not automatically block pending requests for the same time.
- Email/SMS/WhatsApp message sending is not automated. WhatsApp is offered as a direct contact option.
- Google review import is not connected until the owner completes API approval and OAuth setup.
- POS, inventory accounting, live gold-rate feed, online payments and shipping integrations are not included. Gold estimates are available in the owner portal; GST tax-invoice creation remains locked until the owner completes and confirms the required registration and invoice details. The public gold estimator uses only a manually published reference rate.
