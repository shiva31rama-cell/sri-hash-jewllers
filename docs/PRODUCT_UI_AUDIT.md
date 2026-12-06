# Sri Hash Jewellers — Product and UI Audit

Date: 2026-12-06

This audit is the working reference for implementation directly on `main`. Do not create feature or development branches for this project unless the repository owner explicitly changes this instruction.

## Product research

Reference applications reviewed for product patterns (not for copying brand assets or exact screens):

- Tanishq Jewellery Shopping: https://play.google.com/store/apps/details?id=com.titancompany.tanishqapp
  - Category-led catalogue, gold-rate utility, store discovery and appointments.
- CaratLane: https://play.google.com/store/apps/details?id=com.caratlane.android
  - Product discovery, favourites, recently browsed designs and store availability.
- Malabar Gold & Diamonds: https://play.google.com/store/apps/details?id=malabargold.qburst.com.malabargold
  - Customer service, account access and online-to-store support.

## Existing architecture reviewed

- Customer frontend: static HTML, CSS and JavaScript in `site/`.
- Owner portal: separate interface in `site/admin/`.
- Backend: Cloudflare Pages Functions in `functions/`.
- Database: Cloudflare D1 with migrations for products, appointments, media metadata, gold bills and bill-photo relations.
- Owner authentication already exists and is separate from customer authentication.
- Customer accounts and customer-specific API/session handling are not yet implemented.
- Media upload/retrieval depends on the Cloudflare R2 `MEDIA` binding; those features will not work until a storage provider is configured.
- Existing automated checks cover JavaScript syntax, gold calculation tests and SQL migrations. They do not yet prove browser workflows or responsive behaviour on physical devices.
- Current customer site is a long single-page layout and needs a more compact information architecture.
- Current brand SVG is a newly drawn SH mark, not a faithful conversion of the original business logo. Use the approved wordmark/logo asset when supplied; do not invent additional brand imagery.
- Verify the local D1 ID and deployment configuration before deployment; never commit secrets.

## Design requirements

### Customer application
- Browsing remains available without signing in.
- Optional customer Google sign-in.
- Compact, predictable navigation; catalogue, search, categories and product details are primary.
- Appointments, gold-rate/estimator, services and store/contact are clear separate destinations.
- No unnecessary gestures, decorative images, excessive animation or long scrolling.
- Consistent professional typography, spacing, accessible controls and light/dark themes.

### Owner application
- Separate owner workspace and login.
- Server-side authorization on every admin API; hiding controls in the browser is not security.
- Organise modules around Overview, Customers, Catalogue, Billing and Business/Reports.
- Compact tables, clear filters, concise forms and responsive detail views.
- Customer authentication must never grant owner privileges.

### Responsive test widths
Test at 320, 360, 390, 768, 1024, 1280 and 1440 CSS pixels, plus phone/tablet landscape:
- No unintended horizontal overflow.
- No clipped controls, overlapping navigation or inaccessible dialogs.
- Comfortable touch targets and keyboard focus.
- Tables adapt to cards or a deliberate contained scroll region.
- Respect reduced-motion preferences.

## Authentication and storage architecture

- Firebase Authentication can provide optional customer Google sign-in after the Google provider is enabled in Firebase Console.
- Cloudflare Pages Functions must verify Firebase ID tokens server-side. Never trust an email or role sent by the browser.
- Store customer application records in D1 and associate them with the verified Firebase UID.
- Keep the existing owner authentication system separate.
- Firebase Storage is not enabled. New Firebase Storage buckets require Blaze billing; do not claim it is a free replacement for R2.
- Keep Cloudflare Pages, Functions and D1. Select image/file storage only after billing, access control and private bill-image handling are verified.

## Required implementation order

1. Audit routes, APIs, forms, schemas, authorization and current test coverage.
2. Establish a shared design system and compact responsive customer information architecture.
3. Implement optional customer Google sign-in with server-side token verification; preserve owner login separately.
4. Add customer-owned data endpoints only after authorization and schema review.
5. Select and integrate an approved file-storage provider; preserve private bill-image access.
6. Add focused tests for token verification, role separation, API authorization, forms and migrations.
7. Run CI, local Pages/D1 integration checks and browser viewport tests.
8. Review each change before deployment. All commits for this work are to be made directly on `main`, as explicitly requested by the repository owner.

## Blockers

- Need the original high-quality Sri Hash logo/wordmark for accurate brand implementation.
- Firebase Google sign-in provider must be enabled by the Firebase project owner.
- R2 is not configured; media endpoints remain unavailable until storage is configured.
- Current CI is not a substitute for browser and device testing.
