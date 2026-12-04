// Colours for <StatusPill>, from Figma "Admin status pill" (444:10572).
// The keys are the status labels used in the sample data and the API.
export const STATUS_STYLES = {
  // Orders
  New: "bg-tomato text-cream-light",
  Pending: "bg-sun text-ink",
  Scheduled: "bg-sand text-ink",
  "Ready for dispatch": "bg-sky text-ink",
  // Not drawn in Figma; pickup orders share the "ready" colour.
  "Ready for pickup": "bg-sky text-ink",
  "On the way": "bg-tomato text-cream-light",
  Completed: "bg-leaf text-cream-light",
  Cancelled: "bg-ink text-cream-light",
  // Drivers
  Available: "bg-leaf text-cream-light",
  Offline: "bg-sand text-muted",
  // Team
  Active: "bg-leaf text-cream-light",
  Invited: "bg-sun text-ink",
};

export const STATUSES = Object.keys(STATUS_STYLES);
