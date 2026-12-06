# Sri Hash Jewellers — Product, Code and Implementation Audit

**Audit date:** 6 December 2026  
**Source of truth:** `main`  
**Implementation rule:** all project work and documentation are committed directly to `main`; do not create additional branches.

## 1. Actual baseline before this implementation

The `main` branch initially contained only a static customer page, a JavaScript catalogue array and a disabled gold-rate configuration placeholder. Its README explicitly stated that there was no database-backed product system, API, owner portal, customer data store or order-management backend.

The earlier project notes described a more complete application, but that implementation was on other repository refs—not in the then-current `main`. This audit keeps that distinction explicit.

## 2. Reviewed application source now consolidated into main

- Customer site: `site/index.html`, `site/assets/site.css`, `site/assets/site.js`.
- Owner portal: `site/admin/index.html`, `site/admin/admin.css`, `site/admin/admin.js`, `site/admin/gold-desk.js`.
- Pages Functions API: `functions/api/[[path]].js`.
- Shared helpers: `functions/_lib/auth.js`, `functions/_lib/http.js`, `functions/_lib/gold.mjs`.
- D1 schema: `migrations/0001_initial.sql` through `0005_gold_bill_media.sql`.
- Tests and CI: `scripts/gold-calculation.test.mjs`, `.github/workflows/validate.yml`.

This is a real application-code consolidation, not a claim that providers are configured or that the live deployment has been verified.

## 3. Reference product patterns

The prior high-level pattern review used public Google Play listings for:

- Tanishq Jewellery Shopping — category-led discovery, rate utility, store discovery and appointments.
- CaratLane — catalogue discovery, favourites/recently-browsed patterns and store availability.
- Malabar Gold & Diamonds — customer service and online-to-store support.

This was a review of public listing descriptions and product patterns, not full app installation/usability testing. Do not copy third-party brand assets or exact screens.

## 4. Implemented functional scope

### Customer-facing

- D1-backed public profile, catalogue, services, locations and gallery endpoints.
- Catalogue filtering and search in the customer interface.
- Appointment requests with a unique reference and pending status until owner confirmation.
- Private website feedback.
- Optional first-party analytics after visitor consent.
- Optional customer gold estimator using an owner-entered and dated reference rate.

### Owner-facing

- One-time first-owner setup and password login.
- Dashboard and first-party analytics.
- Appointment review/status management, with a database uniqueness rule for confirmed time slots.
- Catalogue, services, locations, gallery and media metadata management.
- Private feedback moderation.
- Business profile settings.
- Gold calculation desk, bill snapshots, CSV export and print/PDF output.
- Optional Google Business Profile review import after owner-authorised API setup.

## 5. Security and data handling

Code-reviewed safeguards include:

- Owner API routes are gated through server-side `requireAdmin`.
- Admin passwords are derived with PBKDF2-HMAC-SHA-256 (310,000 iterations in the reviewed implementation).
- Owner sessions are HMAC-signed and sent in an HttpOnly, Secure, SameSite=Strict cookie with a 12-hour expiry.
- Each owner API request checks the active admin record in D1.
- Public booking and feedback submissions have input validation and IP-hash-based rate limits.
- Private media retrieval checks for an owner session.
- Gold-bill totals are recalculated on the server.
- Customer analytics are opt-in.

This is a source review, not a penetration test or independent security certification. Production secrets, Cloudflare access rules and live bindings still need to be checked.

## 6. Provider and asset state

| Area | Code state | Required follow-up |
|---|---|---|
| Pages / Functions | Included | Verify Pages project, routes, secrets and deployment |
| D1 | Binding and migrations included | Verify configured database ID and migration state |
| R2 | API supports `MEDIA`; binding intentionally not activated | Create/attach intended bucket and test public/private access |
| Firebase customer sign-in | Not integrated | Enable chosen Auth provider, then implement server-side ID-token verification |
| Customer accounts | Not implemented | Add after identity and data-retention design is agreed |
| Google reviews | Optional integration code | Owner-authorised Google API/OAuth credentials |
| Original logo and approved product photos | Not included in available repository files | Add owner-approved assets; do not imply reference records are live inventory |
| Payments / checkout | Not implemented | Outside current scope |

Firebase Authentication and Firebase Storage are separate products. Firebase is planned for optional customer identity; Cloudflare R2 is the proposed file store. No billing-plan change or storage-provider setup is part of this implementation.

## 7. Corrections made in this consolidation

- Brought the reviewed application source into `main` rather than asking the user to switch branches.
- Corrected documentation so it identifies `main` as the working source of truth.
- Removed the R2 binding from Wrangler until the bucket is created and verified.
- Kept the D1 binding explicit without committing secrets.
- Made health reporting check D1 and disclose whether media storage is configured.
- Made upload, media retrieval and media deletion paths return a clear `MEDIA_NOT_CONFIGURED` response when R2 is absent.
- Included the multi-photo gold-bill relation when checking whether media is still referenced.
- Added real-calendar-date validation to owner appointment updates.
- Removed the generated SH emblem from active UI branding; the business name is shown as a text wordmark until the original logo is supplied.

## 8. Validation limits

The repository now has three GitHub Actions workflows:

- JavaScript syntax, gold-calculation unit tests, API route/security regression tests, and SQL migrations against a temporary SQLite database.
- Chromium responsive browser smoke tests for the customer storefront and owner portal.
- A local Cloudflare Pages + D1 integration smoke that applies the full migration set to a disposable local D1 database, starts the real Pages Functions, and tests customer and owner workflows through Chromium.

The API regression tests execute the actual Pages Function handler with a D1 test double. They cover cross-origin rejection, unauthenticated admin access, malformed JSON and required-field validation, booking creation, booking rate limiting, feedback rating validation, public-profile privacy, and signed-owner catalogue creation. They do not connect to the deployed D1 database.

The Pages/D1 integration test uses a real local D1 database and the repository's actual Pages Functions with throwaway CI-only secrets. It verifies local D1 readiness and migrations, unauthenticated owner API rejection, appointment creation, private feedback submission, first-owner setup, owner session persistence after reload, appointment confirmation, feedback review, catalogue create/edit and public catalogue visibility, and owner logout/sign-in. It does not contact the remote D1 database or use production owner credentials.

The responsive tests use deterministic API fixtures with a local static server. They validate front-end rendering and selected interactions, not R2 uploads, Firebase sign-in, Google review import or payment flows.

The current browser pass covers portrait viewport widths only. Physical phones/tablets, phone/tablet landscape, keyboard-only navigation, screen-reader behavior, reduced-motion behavior and full accessibility audits remain release tasks.

## 9. Release sequence

1. Review the consolidated `main` code and both CI workflows.
2. Verify D1 binding and migration state without resetting the existing database.
3. Configure owner secrets and complete one-time owner setup.
4. Repeat customer and owner workflow tests against local D1 (CI now provides this integration check); use a separate owner-approved verification session before any live data or production rollout.
5. Add the original logo and approved product photographs.
6. Configure R2 and test public assets versus private feedback/bill attachments.
7. Implement optional Firebase customer sign-in with server-side token verification; keep the owner role independent.
8. Complete landscape, physical-device, accessibility, privacy, security and production integration checks before production deployment.

Do not enable billing, upload private business/customer files or deploy until the relevant resource, privacy and access-control checks are complete.


## 10. Mobile-first interaction and presentation update

The customer and owner interfaces use a task-first layout designed for narrow devices:

- Customer navigation is reduced to the main destinations; phones receive a four-action bottom bar for Home, Designs, Gold value and Booking.
- The hero presents direct actions instead of a decorative SH monogram. No unofficial logo mark is used.
- A local saved-design shortlist lets customers keep reference designs in the current browser/device without a customer account or server-side shortlist record.
- Product cards become compact horizontal rows on narrow phones.
- Purity grades, quality guidance, Indian Standards references, estimator assumptions and optional booking/feedback fields are progressively disclosed.
- A reusable SVG symbol sheet supplies functional line icons; it is not a substitute business logo.
- The owner workspace uses four primary mobile tabs and a separate More panel for less frequent modules. Desktop retains the grouped sidebar.

Reference patterns reviewed from public app listings (not copied branding or screens):
- Tanishq: category discovery, gold-rate information and appointment/store journeys — https://play.google.com/store/apps/details?id=com.titancompany.tanishqapp
- CaratLane: saved favourites, recently browsed designs, store availability and appointments — https://play.google.com/store/apps/details?id=com.caratlane.android
- Malabar Gold & Diamonds: customer service positioning and its November 2026 app UI update — https://play.google.com/store/apps/details?id=malabargold.qburst.com.malabargold

Catalogue records remain reference designs. Product images appear only when approved media is actually uploaded. Feedback photo attachments are no longer offered in the customer form until secure media storage is connected.

The initial source update was followed by Chromium browser testing and screenshot inspection. A later mobile adjustment hides the duplicate hero quick-actions panel on phone widths (the same destinations remain in the fixed bottom navigation) and reduces the analytics-consent banner height. Tablet and desktop retain the hero panel.

## 11. Responsive browser QA results — 6 December 2026

**Code under test:** `bffcf943a7675833976e9a849041daf4a9820c85` (latest UI implementation before the documentation-only update).

**Successful GitHub Actions run:** https://github.com/shiva31rama-cell/sri-hash-jewllers/actions/runs/47663975345

Both the customer site and the owner portal were rendered in Chromium at 320, 360, 390, 768, 1024, 1280 and 1440 CSS pixels. At every tested width, the reported document width equalled the viewport width; no horizontal document overflow was detected.

Customer interactions exercised:
- Mobile menu opens and closes with its expanded state updated.
- Product search and category filtering.
- Saved design survives a page reload and filters the catalogue.
- Design quick-view opens, shows the selected fixture design, saves an unsaved design and closes.
- Gold estimator advanced fields expand and collapse.
- Customer mobile bottom navigation remains within the viewport.
- Analytics consent banner remains above the fixed mobile navigation.

Owner UI interactions exercised:
- The browser test supplied a mocked owner session and fixture data to test the interface only.
- Four primary mobile tabs are visible; the More panel opens, stays within the viewport above the fixed bottom navigation and navigates to Services.
- Mobile bottom navigation and desktop sidebar switch at the expected breakpoint.
- No horizontal document overflow was detected across the seven widths.

Screenshots were captured at 320, 390, 768 and 1440 CSS pixels for both applications. The workflow artifact is named `sri-hash-responsive-screenshots` and is retained by GitHub Actions for seven days after the run (until 13 December 2026).

**What this pass does not prove:** API responses are mocked; no real D1, Cloudflare Pages Functions, Firebase, R2, production owner credentials or business data were used. The test is Chromium emulation, not testing on a physical handset. Landscape orientation, keyboard/screen-reader behavior, complete accessibility, and real backend workflows still need testing.

## 12. Local Pages + D1 integration QA — 6 December 2026

**Code under test:** `2a00ae614eddda38596c70d92c6eb73002fba98a`.

**Successful GitHub Actions run:** https://github.com/shiva31rama-cell/sri-hash-jewllers/actions/runs/47667068233

The workflow applied migrations `0001` through `0005` to a disposable local D1 database, started the real Pages Functions using Wrangler and exercised the app in Chromium. The run emitted `PAGES_D1_INTEGRATION_PASS`.

The 11 verified checks were:

1. Local D1 health and migrations.
2. Unauthenticated owner API rejection.
3. Customer appointment submission.
4. Customer private feedback submission.
5. One-time owner account setup.
6. Owner session persistence after reload.
7. Owner appointment confirmation.
8. Owner feedback review.
9. Owner catalogue create and edit.
10. Public catalogue visibility after edit.
11. Owner logout and sign-in.

The test uses generated sample data, a temporary local database and throwaway CI-only credentials. The records disappear with the CI runner. It does not use the live D1 database, production owner credentials, real business/customer records, R2, Firebase or payment services.

**Remaining verification:** run a separate owner-approved UAT with test records in the intended environment before release. Physical phones/tablets, landscape, keyboard and screen-reader behavior, full accessibility/security review, storage bindings, Google Business Profile and production deployment are not covered by this integration pass.
