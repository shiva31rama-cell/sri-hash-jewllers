# Customer website

The public website is served from this folder by Cloudflare Pages. Its content is dynamic: the page fetches the business profile, published products, services and locations from the Pages Functions API.

- `index.html` — public website structure.
- `assets/site.css` — responsive customer-facing styles.
- `assets/site.js` — API integration, product rendering, booking, feedback and analytics.
- `assets/brand-mark.svg` — editable vector brand mark.
- `admin/` — private owner portal interface. API authentication is enforced server-side; hiding the page is not the security boundary.

Do not put credentials, admin secrets or private customer information in this folder. Anything in this directory is public.

The owner portal also manages a separate public gallery. Product and gallery files are public only when selected for the public website. Customer feedback attachments remain private and require an authenticated owner session to view.
