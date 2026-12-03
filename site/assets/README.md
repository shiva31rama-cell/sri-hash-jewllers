# Static asset directory

The public website currently uses a text-based SVG favicon. Catalogue photos and videos are uploaded through the owner portal and stored in the Cloudflare R2 bucket bound as `MEDIA`, then served from `/media/*`.

Do not place private customer uploads, credentials, or admin-only documents in this public static asset folder. Only approved brand assets intended for public display belong here.
