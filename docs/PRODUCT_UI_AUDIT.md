# Sri Hash Jewellers — Product and UI Audit

Audit date: 2026-12-06
Audit branch: `feat/professional-storefront-auth`
Base branch: `feat/jewellery-bill-workspace`

## 1. Reference-app research

This is a pattern study, not a request to copy another brand's assets or exact screens.

### Tanishq Jewellery Shopping
Google Play listing: https://play.google.com/store/apps/details?id=com.titancompany.tanishqapp

Observed product patterns in the listing:
- Catalogue organised around jewellery types and materials.
- Gold-rate information is a clear utility rather than mixed into every screen.
- Store discovery and appointment scheduling support the online-to-store journey.
- Product discovery, saved designs, and account-related features are separate user intents.
- The listing's user feedback also highlights the cost of slow navigation and login friction; Sri Hash should keep flows lightweight and sign-in optional for browsing.

### CaratLane — A TATA Product
Google Play listing: https://play.google.com/store/apps/details?id=com.caratlane.android

Observed product patterns in the listing:
- Category-led browsing across rings, earrings, pendants, necklaces, bangles, bracelets and materials.
- Product detail and shortlist/favourites are first-class shopping tasks.
- Store availability, appointments and expert assistance bridge online discovery with physical service.
- Recently browsed and quick-access content reduce repeat navigation.

### Malabar Gold & Diamonds
Google Play listing: https://play.google.com/store/apps/details?id=malabargold.qburst.com.malabargold

Observed product patterns in the listing:
- The app is positioned as a customer service channel as well as a catalogue.
- Cross-device support and customer account/service access matter.
- Recent reviews report performance, account and order-history problems; these are failure modes to avoid, not patterns to copy.

## 2. What the current repository actually contains

Repository: `shiva31rama-cell/sri-hash-jewllers`
Reviewed branch: `feat/jewellery-bill-workspace`
New working branch: `feat/professional-storefront-auth`

- Static HTML/CSS/vanilla JavaScript customer website under `site/`.
- Separate owner portal under `site/admin/`.
- Cloudflare Pages Functions backend under `functions/`.
- Cloudflare D1 migrations for business data, products, appointments, media metadata, gold bills and bill-photo relations.
- Owner authentication exists and uses an HttpOnly, Secure, SameSite=Strict cookie with server-side admin lookup.
- There is no customer account/session model or customer-specific API yet.
- Media upload and media retrieval depend on the `MEDIA` R2 binding. Missing R2 means upload and media retrieval cannot work; ordinary text-only pages/API routes may still work.
- The tracked `wrangler.toml` on this branch still contains `REPLACE_WITH_D1_DATABASE_ID`. Verify the local deployment config separately; never commit real account secrets.
- Existing CI validates JavaScript syntax, gold-calculation tests, and applies SQL migrations to an in-memory SQLite database. It does not perform browser/device visual tests or end-to-end auth/upload tests.
- Existing customer page is a long single-page layout. It has a responsive menu and several media queries, but the information architecture still requires substantial scrolling.
- Existing admin has a dense multi-module sidebar and switches to a bottom navigation on small screens. The CSS needs real-device and narrow-width verification.
- The current `brand-mark.svg` is a newly drawn SH emblem, not the original supplied business logo. Do not treat it as the official mark.

## 3. Design direction for Sri Hash

### Customer application
- Keep catalogue browsing public; do not force sign-in before discovery.
- Use a compact top navigation on desktop and a small, predictable mobile navigation pattern.
- Use category filters, search, product cards and product details as the primary shopping structure.
- Keep gold estimator, services, store/contact and booking as distinct utility destinations.
- Provide Google sign-in as an optional account action; preserve guest browsing and guest enquiry.
- Do not add gestures, decorative motion, fake product imagery or unnecessary settings controls.
- Use the approved business wordmark/logo asset. Until the original asset is supplied, use a clean text wordmark rather than inventing a replacement symbol.

### Owner application
- Keep the owner portal separate from customer navigation.
- Keep all admin APIs protected server-side; hiding admin buttons is not authorization.
- Organise the owner workspace around Overview, Customers, Catalogue, Billing and Business settings/Reports.
- Use compact tables, clear filters, concise forms, and responsive detail views.
- Preserve existing owner password login. Customer Google sign-in must never grant admin privileges.

### Responsive acceptance targets
Test at minimum: 320px, 360px, 390px, 768px, 1024px, 1280px and 1440px widths.
- No unintended horizontal page overflow.
- No clipped controls, inaccessible dialogs or overlapping sticky navigation.
- Touch targets should be comfortably usable.
- Tables should become card/detail layouts or have an explicitly usable contained scroll region.
- Respect reduced-motion preferences and keyboard focus.
- Test portrait and landscape on phones/tablets.

## 4. Identity and backend decisions

- Firebase Authentication may be used for customer Google sign-in, subject to enabling Google as a provider in Firebase Console.
- The browser Firebase config is public configuration, not a service-account secret.
- Cloudflare Pages Functions must verify Firebase ID tokens server-side before accepting customer identity. Never trust an email or role sent by the browser.
- Customer identity and customer records remain in D1; Firebase UID is the external identity key.
- Owner accounts remain in the existing Cloudflare admin authentication system. Firebase customer auth is not an admin login.
- Firebase Storage is not being enabled in this phase. New Firebase Storage buckets require Blaze billing; do not promise a zero-cost replacement for R2.
- Keep Cloudflare Pages + Functions + D1. Choose a file-storage provider only after its billing and private-file access model are verified.

## 5. Implementation sequence

1. Complete route, form, API, schema and responsive audit.
2. Define and implement the shared visual system and compact customer information architecture.
3. Implement customer Google sign-in and server-side Firebase ID-token verification, keeping guest browsing and existing owner login separate.
4. Add customer-owned data endpoints only after authorization rules and schema are reviewed.
5. Review media access and storage provider; preserve private bill-image authorization.
6. Add focused tests for auth verification, role separation, API authorization, forms, migrations and responsive behaviour.
7. Run CI and local Pages/D1 integration tests; then conduct browser checks at the target viewport widths.
8. Open a pull request for review. Do not merge or deploy to production without explicit review.

## 6. Known limitations / blockers

- Original high-resolution brand logo/wordmark asset is needed for faithful brand implementation.
- Firebase Console Google provider must be enabled by the project owner before Google sign-in can complete.
- R2 is not configured. Upload and media endpoints are expected to remain unavailable until a storage binding is configured.
- The current CI does not prove that every browser interaction works; additional automated and manual tests are required.
