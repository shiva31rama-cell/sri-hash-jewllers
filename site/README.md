# SRI HASH Jewellers — Public Website

The customer website is served from this directory by Cloudflare Pages. It loads business information from the same-origin Pages Functions API at `/api/public`.

## Main routes
- `/` — customer website
- `/admin/` — owner sign-in and management portal (requires the configured admin password)
- `/privacy/` — starter privacy notice for owner review
- `/api/public` — public business profile, services, locations, published catalogue items and approved feedback
- `/api/booking` — appointment request endpoint (no payment and no automatic confirmation)

## Business details
The original repository lists the primary phone `8309535451`, alternate contact `8500004309`, email `srihash9801@gmail.com`, service area Bhimavaram and hours 8 AM–9 PM daily. These defaults are stored in the D1 migration and can be changed in the owner portal. Confirm them before production launch.

Product imagery must be uploaded from the admin portal. The old hard-coded image catalogue was removed from the public frontend because those referenced image files were not present in the repository.
