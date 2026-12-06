# Asset management

## Brand identity

The original high-resolution SRI HASH logo/wordmark is not present in the repository files currently available. The application uses the business name as a text wordmark until the owner-approved original asset is supplied. Do not create or substitute a new SH emblem, icon or unofficial logo.

When the approved asset is available, add it under a documented `brand/` path and update the customer and owner interfaces to reference that exact file.

## Product and gallery photography

Do not add unapproved stock imagery or treat reference catalogue records as current inventory.

After Cloudflare R2 is configured and tested:
1. Sign in to `/admin/`.
2. Open **Media library** and upload only business-approved images/videos.
3. Add or edit the catalogue record and assign its public image.
4. Add approved public gallery items through the Gallery module.
5. Keep feedback attachments and gold-bill photos private; do not publish them through the catalogue or public gallery.

Allowed media formats and size limits are enforced by the API. The upload workflow intentionally reports a storage-not-configured message while the R2 `MEDIA` binding is absent.

## Business content

Verify product names, category, photos, descriptions, rates, service descriptions, opening hours and contact details with the owner. Never invent product prices, purity, weights, hallmark/HUID claims, availability or delivery promises.
