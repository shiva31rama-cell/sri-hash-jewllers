// OPTIONAL LIVE GOLD-RATE MODULE
// WHEN TO USE: enable only after a verified gold-rate provider/API is selected.
// WHY THIS IS SEPARATE: API keys and provider secrets must never be hard-coded into public frontend files.
// CURRENT STATUS: disabled for launch, because SRI HASH requested no gold-rate display for now.
export const GOLD_RATE_CONFIG = {
  enabled: false,
  show24K: false,
  show22K: false,
  show18K: false,
  showSilver: false,
  provider: null,
  endpoint: null,
};

// FUTURE SUGGESTION:
// Put the provider request behind a Cloudflare Worker, then return only the
// values needed by the website. Add caching so the worker is not called on every visit.
