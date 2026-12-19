// Sales kept on this device, until the API has sales over a range and by
// dish (Sales analytics). The full orders are already in the API's
// database, and its daily report (fetchDailyReport) has each day's totals;
// this only lets the page show hours, dishes and categories meanwhile.
//
// lib/api.js writes a sale here for every paid order the dashboard sees on
// the kitchen board, from the order's receipt, and updates it when the
// order leaves the board (completed or cancelled). So it holds the orders
// that came in while an admin or the attendant had the dashboard open on
// this device, in this browser. Clearing the browser's data clears it.
//
// A sale, the shape src/lib/salesReport.js reads (see src/data/sales.js):
//   code, placedAt (when it was paid), type "delivery" | "pickup",
//   payment "online" | "cash" | "transfer" | "pos",
//   items [{ dishId, name, category, protein, qty, price }] (price = line
//   total), packs, deliveryFee, discount, total (naira), cancelled

const KEY = "esweet-admin:sales-log:v1";
// Older sales are dropped; the custom range reaches back this far.
export const LOG_DAYS = 120;
const DAY_MS = 86400000;

const empty = () => ({ startedAt: null, sales: {} });

const read = () => {
  try {
    const stored = JSON.parse(window.localStorage.getItem(KEY));
    if (stored && typeof stored.sales === "object") return stored;
  } catch {
    // Unreadable: start again.
  }
  return empty();
};

let log = null;
const current = () => {
  log ??= read();
  return log;
};

const write = () => {
  const cutoff = Date.now() - LOG_DAYS * DAY_MS;
  Object.entries(log.sales).forEach(([code, sale]) => {
    if (Date.parse(sale.placedAt) < cutoff) delete log.sales[code];
  });
  try {
    window.localStorage.setItem(KEY, JSON.stringify(log));
  } catch {
    // Storage full or blocked (private browsing): keep it for this tab.
  }
};

// Another tab of the dashboard on this device wrote a sale.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === KEY) log = null;
  });
}

export const hasSale = (code) => Boolean(current().sales[code]);

export const saveSale = (sale) => {
  const state = current();
  state.startedAt ??= new Date().toISOString();
  state.sales[sale.code] = sale;
  write();
};

/** Kept sales (not cancelled) paid from `start` up to, not including, `end`. */
export const loggedSalesBetween = (start, end) =>
  Object.values(current().sales)
    .filter((sale) => {
      const at = Date.parse(sale.placedAt);
      return !sale.cancelled && at >= start.getTime() && at < end.getTime();
    })
    .sort((a, b) => Date.parse(a.placedAt) - Date.parse(b.placedAt));

/** When this device logged its first sale (ISO), or null. */
export const logStartedAt = () => current().startedAt;
