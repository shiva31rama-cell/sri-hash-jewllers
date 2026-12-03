# SRI HASH Jewellers — Customer Enquiry Website

A mobile-first static jewellery showcase and enquiry website for SRI HASH Jewellers, serving customers in Bhimavaram.

The site lets visitors browse reference jewellery designs, filter the catalogue by category, and prepare custom-design or product enquiries through WhatsApp.

> **Project status:** Static frontend website. It does not currently include a product database, admin dashboard, shopping cart, payment gateway, order-management backend, or live gold-rate provider. Catalogue images are reference/design imagery; product-specific price, purity, weight, and availability must be confirmed directly with the business.

## Current features

- Responsive landing page and mobile navigation
- Jewellery catalogue rendered from a central JavaScript data array
- Category filters for necklace, pendant, bridal, earrings, bangle, bracelet, ring, silver, and chain designs
- Custom jewellery enquiry form
- Product-specific WhatsApp enquiry links
- Direct call, email, and WhatsApp contact links
- Central configuration file for optional gold-rate display
- Static asset organisation for brand and jewellery imagery

## Technology

- HTML5
- CSS3
- Vanilla JavaScript
- Static hosting compatible with Cloudflare Pages

No frontend framework or server-side runtime is required for the current site.

## Repository structure

```text
sri-hash-jewllers/
├── site/
│   ├── index.html           # Main page and responsive styles
│   ├── app.js               # Catalogue rendering and enquiry interactions
│   ├── _headers             # Static-host response headers
│   ├── config/
│   │   └── gold-rate.js     # Optional gold-rate configuration
│   ├── assets/
│   │   ├── README.md        # Asset naming and upload conventions
│   │   ├── brand/
│   │   └── jewellery/
│   └── README.md
└── README.md
```

## Run locally

Open `site/index.html` in a browser, or serve the `site/` folder with a local static server.

For example, with Python:

```bash
python -m http.server 8000 --directory site
```

Then open `http://localhost:8000`.

## Deploy as a static site

For Cloudflare Pages or another static host:

- Repository: this repository
- Build command: none
- Output / publish directory: `site`

Deploy the contents of `site/` as the web root so paths such as `assets/brand/` and `assets/jewellery/` resolve correctly.

## Catalogue and business-data rules

- Keep catalogue entries in `site/app.js`.
- Upload approved assets under `site/assets/` and preserve the documented filenames.
- Replace reference imagery with owner-approved product photographs before treating the site as a live catalogue.
- Never invent or imply a price, gold purity, product weight, stock status, hallmark, or delivery commitment.
- Confirm phone numbers, business hours, email, and all customer-facing details with the owner before release.
- Gold-rate data must come from a verified provider and display its source and update time.

## Backend work not yet included

A future production version would need a secure backend for product management, confirmed pricing and inventory, enquiry storage, order status, and any customer/admin accounts. Provider secrets must remain server-side; do not put them in browser JavaScript.

## Suggested release checklist

- Owner-approved brand logo and product images uploaded
- All catalogue names and categories reviewed
- Contact links tested on mobile
- WhatsApp enquiry text verified
- Static-host paths and headers checked after deployment
- Accessibility, keyboard navigation, and form validation reviewed
