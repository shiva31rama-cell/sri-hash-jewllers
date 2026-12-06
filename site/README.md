# Customer website

Cloudflare Pages serves the public customer application from this folder.

- `index.html` — storefront structure and customer-facing sections.
- `assets/site.css` — responsive customer styles and theme support.
- `assets/site.js` — D1 API integration, catalogue rendering, appointment requests, feedback and consent-based analytics.
- `assets/gold-math.js` — shared gold-value calculation helpers.
- `admin/` — separate owner workspace interface. Server-side API authentication is the security boundary; the page path itself is not private.

Do not place credentials, admin secrets or private customer information in this folder. Everything here is publicly served.

Products and public gallery assets are served through the API after an owner publishes them. Customer feedback photos and gold-bill photos are private and require an authenticated owner session. These upload/view flows remain unavailable until the R2 `MEDIA` binding is configured.
