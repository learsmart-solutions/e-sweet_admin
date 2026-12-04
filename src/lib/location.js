// Shared rules for live driver locations.

// A fix older than this is "Location not updating" (Figma: grey it out
// after 3 minutes and suggest a call).
export const STALE_AFTER_MS = 3 * 60 * 1000;

export const isStale = (fix, now = Date.now()) =>
  !fix || now - Date.parse(fix.at) > STALE_AFTER_MS;
