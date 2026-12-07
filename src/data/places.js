// Sample map points for the live dispatch map. The kitchen is the container
// on Idiroko Road, Sango Otta. Drop-off points are rough positions for the
// sample addresses; the real API should send the customer's pin (from the
// checkout map) with each delivery order. Read them through
// src/lib/api.js, not directly.

export const KITCHEN = { name: "e'sweet kitchen", lat: 6.6933, lng: 3.2367 };

// address (as written on the sample orders) → { lat, lng }
export const ADDRESS_POINTS = {
  "20A Idiroko Road, Sango Otta": { lat: 6.6961, lng: 3.2418 },
  "5 Ijoko Road, Ota": { lat: 6.7049, lng: 3.2531 },
  "3 Oju Ore Estate, Ota": { lat: 6.6798, lng: 3.2148 },
  "Covenant University, Hall 4": { lat: 6.6736, lng: 3.1611 },
  "12 Lusada Road, Atan": { lat: 6.7215, lng: 3.1683 },
  "7 Joju Road, Sango Otta": { lat: 6.6886, lng: 3.2478 },
  "Ota Industrial Estate, Gate 2": { lat: 6.6852, lng: 3.2251 },
};

// Where each driver was last seen when the page loads. `minutesAgo` sets how
// old that fix is: Yusuf switched off a while ago, so his is stale.
export const RIDER_START = {
  "r-musa": { lat: 6.6851, lng: 3.2012, minutesAgo: 0 },
  "r-segun": { lat: 6.6935, lng: 3.2371, minutesAgo: 0 },
  "r-yusuf": { lat: 6.7012, lng: 3.2433, minutesAgo: 42 },
};
