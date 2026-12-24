import {
  ApiError,
  NOT_MODIFIED,
  apiRequest,
  koboFromNaira,
  nairaFromKobo,
  newIdempotencyKey,
  simulateRequest,
} from "./request";
import { CATEGORIES, MENU } from "../data/menu";
import { ORDERS } from "../data/orders";
import { CUSTOMERS, RIDERS, TEAM } from "../data/people";
import { KITCHEN, RIDER_START } from "../data/places";
import { HISTORY_DAYS, salesBetween } from "../data/sales";
import { CUSTOM_PLATE_ID, PORTION_LABEL } from "./customPlate";
import { hasSale, logStartedAt, loggedSalesBetween, saveSale } from "./salesLog";
import {
  buildSalesReport,
  exportRows,
  parseDay,
  periodDayKeys,
  periodFor,
  serverSales,
} from "./salesReport";
import { directPhotoLink } from "./photoLink";
import { countedNames } from "./format";

// Every page reads and changes data through these functions only. Most of
// them call the e'sweet API (e-sweet-backend, through lib/request.js) and
// turn its answers into the shapes the pages were built on, so the pages
// barely know the difference:
//
//   Orders, kitchen, driver app   GET /kitchen/orders (polled) and the
//                                 moves under /kitchen/orders/{code}/…
//   Pickup counter                /counter/orders, confirm-payment
//   Receipts                      /kitchen/orders/{code}/receipt
//   Menu and stock                /admin/menu (admins), /menu (everyone else)
//   Sides and proteins            /admin/option-groups, /admin/options
//   Store settings                /admin/store
//   Team invites                  POST /staff/invites
//   Today's money                 /admin/reports/daily, /counter/totals
//
// The API has nothing yet for: the team list, customers, driver locations
// and drivers' online status, and sales over a range of days. Those keep
// the sample data below, marked "Stand-in", until it does. Some things live
// only on this device until then: the driver's online switch, their
// "delivered today" count, pending invites, and the reasons staff give for
// cancelling.
//
// Anything that changes data tells subscribers, so every open page (and the
// sidebar counts) updates; useRequest does this for you.

// Where the kitchen is, for the dispatch map.
export const KITCHEN_LOCATION = KITCHEN;

const listeners = new Set();
let version = 0;

export const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const getVersion = () => version;

const changed = () => {
  version += 1;
  listeners.forEach((listener) => listener());
};

const copy = (value) => structuredClone(value);

class NotFoundError extends Error {
  constructor(what) {
    super(`${what} not found`);
    this.name = "NotFoundError";
  }
}

const findOrThrow = (list, id, what) => {
  const item = list.find((entry) => entry.id === id);
  if (!item) throw new NotFoundError(what);
  return item;
};

// A field the server refused, so the page can show it by that field.
export class ValidationError extends Error {
  constructor(field, message) {
    super(message);
    this.name = "ValidationError";
    this.field = field;
  }
}

// API validation answers as ValidationError (with the field the page
// knows), anything else as it is.
const asValidation = (error, fields = {}) => {
  if (error instanceof ApiError && error.code === "VALIDATION_ERROR") {
    const field = error.field?.split(".")[0];
    return new ValidationError(fields[field] ?? field ?? "form", error.message);
  }
  return error;
};

// ── Store (fees and hours) ──────────────────────────────────────────────

// Take-away pack price in naira, so pages can show "Take-away packs (3 ×
// ₦200)". It's the store's setting (GET /store), refreshed with the menu;
// the server prices every order with it anyway.
export let PACK_PRICE = 200;

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

const toStoreSettings = (settings) => ({
  orderingPaused: settings.orderingPaused,
  packFee: nairaFromKobo(settings.packUnitFeeKobo),
  deliveryFee: nairaFromKobo(settings.deliveryFeeKobo),
  // day → { open: "10:00", close: "21:00" } or null (closed all day)
  hours: Object.fromEntries(DAYS.map((day) => [day, settings.openingHours[day] ?? null])),
  timezone: settings.timezone,
});

/** Admin: the store as staff edit it. */
export const fetchStoreSettings = async () => {
  const settings = toStoreSettings(await apiRequest("/admin/store"));
  PACK_PRICE = settings.packFee;
  return settings;
};

/**
 * Admin: pause ordering, change fees or replace the opening hours. Send
 * only what changes: { orderingPaused?, packFee?, deliveryFee?, hours? }
 * (fees in naira; hours for all seven days).
 */
export const saveStoreSettings = async (patch) => {
  const body = {};
  if (patch.orderingPaused !== undefined) body.orderingPaused = patch.orderingPaused;
  if (patch.packFee !== undefined) body.packUnitFeeKobo = koboFromNaira(patch.packFee);
  if (patch.deliveryFee !== undefined) body.deliveryFeeKobo = koboFromNaira(patch.deliveryFee);
  if (patch.hours !== undefined) body.openingHours = patch.hours;
  try {
    const settings = toStoreSettings(
      await apiRequest("/admin/store", { method: "PATCH", body }),
    );
    PACK_PRICE = settings.packFee;
    changed();
    return settings;
  } catch (error) {
    throw asValidation(error, {
      packUnitFeeKobo: "packFee",
      deliveryFeeKobo: "deliveryFee",
      openingHours: "hours",
    });
  }
};

// The public store state (GET /store): open now, paused, fees, today's
// hours. Any role can read it; the till uses it for the pack price.
export const fetchStore = async () => {
  const store = await apiRequest("/store");
  PACK_PRICE = nairaFromKobo(store.packUnitFeeKobo);
  return {
    open: store.open,
    paused: store.paused,
    packFee: PACK_PRICE,
    deliveryFee: nairaFromKobo(store.deliveryFeeKobo),
    todayHours: store.todayHours,
  };
};

// ── Orders: the kitchen board ───────────────────────────────────────────
//
// GET /kitchen/orders is the staff board: paid orders not yet finished
// (received, preparing, ready, out for delivery). It's polled with
// `since`, and answers 304 while nothing has changed. Board orders carry no
// prices: the dashboard shows money only for walk-ins it placed itself.
//
// API status → the StatusPill labels the pages use:
//   received                Pending (waiting for staff to send it on)
//   preparing               Pending, with sentToKitchenAt (in the kitchen)
//   ready                   Ready for dispatch / Ready for pickup
//   out_for_delivery        On the way
//   completed               Completed
//   cancelled, rejected     Cancelled
//
// Finished orders leave the board. Ones this device moved keep the status
// the API answered with; for others, an order that leaves while received
// or preparing was turned down or cancelled (those are its only ways off
// the board), and one that leaves while ready or on the way is counted as
// completed (it could have been cancelled; the board doesn't say).

const POLL_MS = 8000;

const LABELS = {
  awaiting_payment: "Awaiting payment",
  received: "Pending",
  preparing: "Pending",
  out_for_delivery: "On the way",
  completed: "Completed",
  cancelled: "Cancelled",
  rejected: "Cancelled",
  expired: "Cancelled",
};

const readyLabel = (type) => (type === "delivery" ? "Ready for dispatch" : "Ready for pickup");
const labelFor = (status, type) => (status === "ready" ? readyLabel(type) : LABELS[status] ?? "Pending");

const pad3 = (n) => String(n).padStart(3, "0");

const formatAddress = (address) =>
  address ? [address.street, address.area, address.state].filter(Boolean).join(", ") : "";

// Codes opened on this device, so their NEW tag goes. Kept for the tab.
const seen = new Set();

// Money and payment for walk-ins this device placed (the board has none):
// code → { subtotal, packs, total, paymentMethod, cashReceived, change }.
const counterMoney = new Map();

const historyFor = (raw, type) =>
  [
    raw.receivedAt && { status: "Placed", at: raw.receivedAt },
    raw.acceptedAt && { status: "Sent to kitchen", at: raw.acceptedAt },
    raw.readyAt && { status: readyLabel(type), at: raw.readyAt, by: "chef" },
    raw.outForDeliveryAt && { status: "On the way", at: raw.outForDeliveryAt },
  ].filter(Boolean);

// A plate's picks and note, as the board, counter orders and receipts send
// them ({ options: [{ groupLabel, name }], note }), in one line for the
// kitchen: "Turkey · Dodo, Moin moin · “Less pepper”". Empty for none.
const EXTRA_PORTION_LABEL = "Extra portion";
export const picksText = (item) => {
  const byGroup = new Map();
  (item.options ?? []).forEach((option) => {
    byGroup.set(option.groupLabel, [...(byGroup.get(option.groupLabel) ?? []), option.name]);
  });
  // An extra portion is another dish on the plate ("Extra: Spaghetti"), so
  // it says so: a bare "Spaghetti" could be read as a side.
  const parts = [...byGroup].map(([label, names]) =>
    label === EXTRA_PORTION_LABEL ? `Extra: ${countedNames(names)}` : countedNames(names),
  );
  if (item.note?.trim()) parts.push(`“${item.note.trim()}”`);
  return parts.join(" · ");
};

// A BoardOrder (or the board order a move answers with) in the page shape.
const toOrder = (raw) => {
  const type = raw.fulfilmentType;
  const walkIn = raw.source === "walk_in_counter";
  const money = counterMoney.get(raw.code);
  return {
    id: raw.code,
    code: `#${raw.code}`,
    apiStatus: raw.status,
    type,
    status: labelFor(raw.status, type),
    isNew: raw.status === "received" && !seen.has(raw.code),
    sentToKitchenAt: raw.status === "received" ? null : raw.acceptedAt,
    placedAt: raw.receivedAt ?? raw.acceptedAt ?? new Date().toISOString(),
    scheduledFor: null,
    customerId: null,
    customer: {
      name: raw.customerName || (walkIn ? "Walk-in" : "Customer"),
      phone: raw.phone ?? "",
    },
    address: formatAddress(raw.address),
    landmark: raw.address?.directions ?? "",
    dropOff: null,
    items: raw.items.map((item, index) => ({
      id: `${raw.code}-${index}`,
      qty: item.quantity,
      name: item.name,
      options: picksText(item),
      price: null,
    })),
    note: raw.kitchenNote ?? "",
    payment: walkIn ? "Paid at counter" : "Paid online",
    walkIn,
    callNumber: raw.callNumber,
    ticketNumber: raw.callNumber != null ? pad3(raw.callNumber) : raw.code.slice(-3),
    packCount: raw.packCount,
    subtotal: money?.subtotal ?? null,
    packs: money?.packs ?? null,
    deliveryFee: null,
    total: money?.total ?? null,
    paymentMethod: money?.paymentMethod ?? null,
    cashReceived: money?.cashReceived ?? null,
    change: money?.change ?? null,
    riderId: null,
    cancelReason: raw.cancelReason ?? null,
    history: historyFor(raw, type),
  };
};

const board = {
  version: null,
  raw: new Map(), // code → BoardOrder, as the API last sent it
  finished: new Map(), // code → page order, finished while this tab was open
  loaded: false,
};

const boardOrders = () => [
  ...[...board.raw.values()].map(toOrder),
  ...board.finished.values(),
];

// An order that left the board between polls (see the note above).
const finishedFromBoard = (raw) => {
  const left = ["received", "preparing"].includes(raw.status) ? "cancelled" : "completed";
  const order = toOrder({ ...raw, status: left });
  order.history.push({ status: order.status, at: new Date().toISOString() });
  return order;
};

let boardRequest = null;
// Counts moves made on this device. A poll that was already on its way when
// a move landed can carry the order's old status, so its answer is dropped
// (the version stays, and the next poll fetches the board again).
let movesMade = 0;

/** Fetches the board (304 keeps the copy we have). Resolves with the orders. */
const loadBoard = () => {
  if (boardRequest) return boardRequest;
  const query = board.version != null ? `?since=${board.version}` : "";
  const movesAtStart = movesMade;
  boardRequest = apiRequest(`/kitchen/orders${query}`)
    .then((answer) => {
      const stale = board.loaded && movesMade !== movesAtStart;
      if (answer !== NOT_MODIFIED && !stale) {
        const next = new Map(answer.orders.map((raw) => [raw.code, raw]));
        const left = [];
        if (board.loaded) {
          board.raw.forEach((raw, code) => {
            if (!next.has(code) && !board.finished.has(code)) {
              board.finished.set(code, finishedFromBoard(raw));
              left.push(code);
            }
          });
        }
        logSales([...next.keys()], left);
        board.raw = next;
        board.version = answer.version;
        board.loaded = true;
        changed();
      }
      return boardOrders();
    })
    .finally(() => {
      boardRequest = null;
    });
  return boardRequest;
};

let pollTimer = null;

// Keeps the board fresh while the dashboard is open: every few seconds
// while the tab is visible, and straight away when it comes back. Stops on
// a 401 (signed out); the next fetchOrders starts it again.
export const startBoardPolling = () => {
  if (pollTimer) return;
  const poll = () => {
    if (document.visibilityState !== "visible") return;
    loadBoard().catch((error) => {
      if (error instanceof ApiError && error.status === 401) stopBoardPolling();
    });
  };
  pollTimer = window.setInterval(poll, POLL_MS);
  document.addEventListener("visibilitychange", poll);
  stopPoll = () => document.removeEventListener("visibilitychange", poll);
  if (!board.loaded) poll();
};

let stopPoll = () => {};
const stopBoardPolling = () => {
  window.clearInterval(pollTimer);
  pollTimer = null;
  stopPoll();
};

/** Forget everything loaded for the last person (after signing in again). */
export const resetStaffData = () => {
  stopBoardPolling();
  board.version = null;
  board.raw = new Map();
  board.finished = new Map();
  board.loaded = false;
  seen.clear();
  counterMoney.clear();
  saleLogging.off = false;
  saleLogging.tried.clear();
  menuCache = null;
  useAdminMenu = true;
  changed();
};

export const fetchOrders = async () => {
  startBoardPolling();
  return copy(await loadBoard());
};

export const fetchOrder = async (id) => {
  const orders = await fetchOrders();
  const order = orders.find((entry) => entry.id === id);
  if (!order) throw new NotFoundError("Order");
  return order;
};

// Synchronous, for the sidebar's red counts: orders waiting for staff to
// send them to the kitchen, and orders the chef has to cook.
export const countPendingOrders = () =>
  [...board.raw.values()].filter((raw) => raw.status === "received").length;
export const countToCook = () =>
  [...board.raw.values()].filter((raw) => raw.status === "preparing").length;

// Ready on an order that's no longer in the kitchen. `cancelled` tells the
// chef to stop cooking, rather than that the attendant moved it on.
export class AlreadyReadyError extends Error {
  constructor(order) {
    super(`${order.code} isn't waiting in the kitchen any more`);
    this.name = "AlreadyReadyError";
    this.cancelled = order.status === "Cancelled";
    this.cancelReason = order.cancelReason ?? null;
  }
}

// A board move: POST /kitchen/orders/{code}/{action}. The answer is the
// order as it is now; one that has finished leaves the board.
const move = async (id, action, body) => {
  const raw = await apiRequest(`/kitchen/orders/${encodeURIComponent(id)}/${action}`, {
    method: "POST",
    ...(body ? { body } : {}),
  });
  movesMade += 1;
  seen.add(raw.code);
  if (IN_PROGRESS.has(raw.status)) {
    board.raw.set(raw.code, raw);
  } else {
    board.raw.delete(raw.code);
    logSales([], [raw.code]);
    const order = toOrder({ ...raw, cancelReason: body?.reason });
    order.history.push({ status: order.status, at: new Date().toISOString() });
    board.finished.set(raw.code, order);
  }
  changed();
  return toOrder(raw);
};

const IN_PROGRESS = new Set(["received", "preparing", "ready", "out_for_delivery"]);

const statusOf = (id) =>
  board.raw.get(id)?.status ?? board.finished.get(id)?.apiStatus ?? null;

// "Send to kitchen": received → preparing. The chef then marks it ready.
export const sendToKitchen = (id) => move(id, "accept");

// The chef's Ready button: preparing → ready. When someone else has moved
// it on (or cancelled it) the API answers INVALID_STATE_TRANSITION; the
// board is reloaded so the chef sees why.
export const markOrderReady = async (id) => {
  try {
    return await move(id, "ready");
  } catch (error) {
    if (error instanceof ApiError && error.code === "INVALID_STATE_TRANSITION") {
      const orders = await loadBoard().catch(() => boardOrders());
      const order = orders.find((entry) => entry.id === id) ?? { code: `#${id}`, status: "Cancelled" };
      throw new AlreadyReadyError(order);
    }
    throw error;
  }
};

// Cancels an order, with the reason staff picked ("Item sold out",
// "Kitchen closing", "Customer asked"). The customer gets a fixed message,
// never the reason. Which move depends on where the order is: one not yet
// accepted is rejected; one cooking or ready is cancelled; one on the way
// is a failed delivery, which only admins (and the driver, below) may do.
export const cancelOrder = (id, reason) => {
  const status = statusOf(id);
  const action =
    status === "received" ? "reject" : status === "out_for_delivery" ? "delivery-failed" : "cancel";
  return move(id, action, { reason });
};

// The other moves, by the label the page moves the order to:
//   On the way   a driver picked it up (out-for-delivery; the API gives the
//                delivery to whoever sends it)
//   Completed    delivered (deliveries) or collected (pickups)
export const updateOrderStatus = (id, status) => {
  if (status === "On the way") return move(id, "out-for-delivery");
  if (status === "Completed") {
    const raw = board.raw.get(id);
    return move(id, raw?.fulfilmentType === "delivery" ? "delivered" : "collected");
  }
  throw new Error(`Can't move an order to ${status}`);
};

export const markOrderSeen = async (id) => {
  if (!seen.has(id)) {
    seen.add(id);
    changed();
  }
  return boardOrders().find((order) => order.id === id) ?? null;
};

// ── Pickup counter (walk-ins) ───────────────────────────────────────────

// The till shows "Ticket #…" before the order exists; the API hands out
// the real call number when the walk-in is paid.
export const nextTicketNumber = () => null;

// Errors that leave the order waiting for its payment carry `pendingOrder`
// ({ code, total, raw }). The till keeps it and charges that same order on
// the next try, so a retry never makes a second order; closing the payment
// dialog cancels it (cancelCounterOrder).
const withPending = (error, order) =>
  Object.assign(error, { pendingOrder: { code: order.code, total: nairaFromKobo(order.totalKobo), raw: order } });

export class NotEnoughCashError extends Error {
  constructor(short) {
    super(`Cash received is ₦${short.toLocaleString("en-NG")} short of the total`);
    this.name = "NotEnoughCashError";
  }
}

// The server priced the order differently from the till (packs follow each
// dish's needsPack, and the pack fee may have changed). Nothing was charged
// yet: staff charge the server's total.
export class TotalChangedError extends Error {
  constructor(tillTotal, total) {
    super(
      `The total is ₦${total.toLocaleString("en-NG")}, not ₦${tillTotal.toLocaleString("en-NG")}. Charge ₦${total.toLocaleString("en-NG")}.`,
    );
    this.name = "TotalChangedError";
  }
}

// Saving the payment failed and we couldn't find out whether the server
// recorded it (no signal, say). The order is left alone: staff check Live
// orders before taking the money again.
export class PaymentUnclearError extends Error {
  constructor(code) {
    super(`We couldn't tell if the payment for #${code} was saved. Check Live orders before you charge again.`);
    this.name = "PaymentUnclearError";
  }
}

// The order was cancelled or expired before it was paid.
export class OrderGoneError extends Error {
  constructor(code) {
    super(`#${code} was cancelled before it was paid. Charge the ticket again.`);
    this.name = "OrderGoneError";
  }
}

const CHANNELS = { cash: "cash", transfer: "bank_transfer", pos: "card" };
const PAID = new Set([...IN_PROGRESS, "completed"]);

/** Cancels a walk-in that's still waiting for its payment. Never throws. */
export const cancelCounterOrder = (code, reason = "Not paid") =>
  apiRequest(`/counter/orders/${encodeURIComponent(code)}/cancel`, {
    method: "POST",
    body: { reason },
  }).catch(() => {});

// Records the payment. When the answer is lost or refused for a reason
// other than short cash, the order is looked up (GET /counter/orders/{code})
// before anything else happens: paid means carry on (a retry of a payment
// that was saved answers ORDER_NOT_PAYABLE), still awaiting payment means
// it can be charged again, and no answer means we can't tell.
const confirmPayment = async (order, payment) => {
  const isCash = payment.method === "cash";
  try {
    return await apiRequest(`/counter/orders/${encodeURIComponent(order.code)}/confirm-payment`, {
      method: "POST",
      body: {
        channel: CHANNELS[payment.method],
        amountReceivedKobo: isCash ? koboFromNaira(payment.received) : order.totalKobo,
      },
    });
  } catch (error) {
    if (error instanceof ApiError && error.code === "AMOUNT_BELOW_TOTAL") {
      throw withPending(new NotEnoughCashError(nairaFromKobo(order.totalKobo) - (payment.received ?? 0)), order);
    }
    let current;
    try {
      current = await apiRequest(`/counter/orders/${encodeURIComponent(order.code)}`);
    } catch {
      throw new PaymentUnclearError(order.code);
    }
    if (PAID.has(current.status)) return current;
    if (current.status === "awaiting_payment") throw withPending(error, current);
    throw new OrderGoneError(order.code);
  }
};

// Places a walk-in order from the till, takes the payment and sends it to
// the kitchen, in three calls:
//   1. POST /counter/orders: the order, priced by the server (awaiting payment)
//   2. POST /counter/orders/{code}/confirm-payment: the money staff took
//   3. POST /kitchen/orders/{code}/accept: into the kitchen
// Step 2 only runs once the server's total matches what staff are charging
// (`expectedTotal`, naira); otherwise TotalChangedError hands back the
// order with the server's total. Pass that back as `pending` to charge it.
//
//   items    [{ menuItemId, qty, name, options, price }]  price = line total
//   payment  { method: "cash" | "transfer" | "pos", received? }
export const createWalkInOrder = async ({ customer, items, note, payment, expectedTotal, pending }) => {
  let order = pending?.raw;
  if (!order) {
    const name = customer.name?.trim();
    const phone = customer.phone?.trim();
    order = await apiRequest("/counter/orders", {
      method: "POST",
      headers: { "Idempotency-Key": newIdempotencyKey() },
      body: {
        // A plate's picks and note go with its line; the API checks them
        // against the dish's groups and prices the plate.
        items: items.map((item) => ({
          menuItemId: item.menuItemId,
          quantity: item.qty,
          ...(item.optionIds?.length ? { optionIds: item.optionIds } : {}),
          ...(item.portionIds?.length ? { portionIds: item.portionIds } : {}),
          ...(item.extraPortionIds?.length ? { extraPortionIds: item.extraPortionIds } : {}),
          ...(item.ownPack ? { ownPack: true } : {}),
          ...(item.note?.trim() ? { note: item.note.trim().slice(0, 140) } : {}),
        })),
        ...(name ? { customerName: name } : {}),
        ...(phone ? { phone } : {}),
        ...(note?.trim() ? { kitchenNote: note.trim().slice(0, 300) } : {}),
      },
    }).catch((error) => {
      throw asValidation(error, { phone: "phone", customerName: "name" });
    });
  }

  const total = nairaFromKobo(order.totalKobo);
  if (expectedTotal !== total) {
    throw withPending(new TotalChangedError(expectedTotal, total), order);
  }

  const isCash = payment.method === "cash";
  if (isCash && !((payment.received ?? 0) >= total)) {
    throw withPending(new NotEnoughCashError(total - (payment.received ?? 0)), order);
  }

  const paid = await confirmPayment(order, payment);

  counterMoney.set(order.code, {
    subtotal: nairaFromKobo(order.subtotalKobo),
    packs: nairaFromKobo(order.packFeeKobo),
    total,
    paymentMethod: payment.method,
    cashReceived: isCash ? payment.received : null,
    change: isCash ? payment.received - total : null,
  });

  // Paid: into the kitchen. If this step fails (or it was already accepted)
  // the order is still paid and shows on Live orders.
  let placed;
  try {
    placed = await move(order.code, "accept");
  } catch {
    await loadBoard().catch(() => {});
    placed = boardOrders().find((entry) => entry.id === order.code) ?? null;
  }
  changed();
  // The call number is handed out when the payment is confirmed: the
  // create answer has none.
  const callNumber = paid?.callNumber ?? placed?.callNumber ?? null;
  return copy({
    ...(placed ?? {}),
    id: order.code,
    code: `#${order.code}`,
    walkIn: true,
    type: "pickup",
    callNumber,
    ticketNumber: callNumber != null ? pad3(callNumber) : order.code.slice(-3),
    customer: { name: order.customerName || "Walk-in", phone: order.phone ?? "" },
    items: order.items.map((item, index) => ({
      id: `${order.code}-${index}`,
      qty: item.quantity,
      name: item.name,
      options: picksText(item),
      price: nairaFromKobo(item.lineTotalKobo),
    })),
    ...counterMoney.get(order.code),
    payment: "Paid at counter",
    placedAt: order.placedAt,
  });
};

/** Walk-in orders still waiting for their payment, oldest first. */
export const fetchUnpaidCounterOrders = async () =>
  (await apiRequest("/counter/orders")).orders ?? [];

// Today in Lagos as YYYY-MM-DD. /counter/totals and /admin/reports/daily
// need `date` (422 without it); the kitchen's day is Lagos time.
const lagosToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

/** Counter money confirmed on a Lagos day (YYYY-MM-DD, today if left out). */
export const fetchCounterTotals = async (date = lagosToday()) => {
  const totals = await apiRequest(`/counter/totals?date=${encodeURIComponent(date)}`);
  return {
    date: totals.date,
    count: totals.count,
    total: nairaFromKobo(totals.totalKobo),
    byChannel: totals.byChannel.map((row) => ({ ...row, total: nairaFromKobo(row.totalKobo) })),
    byStaff: totals.byStaff.map((row) => ({ ...row, total: nairaFromKobo(row.totalKobo) })),
  };
};

// ── Receipts ────────────────────────────────────────────────────────────
//
// GET /kitchen/orders/{code}/receipt (admin and attendant): any paid order,
// web or walk-in, with the prices it was placed at, how it was paid and who
// served it. The board has no money, so this is the only place a web
// order's prices come from. A receipt:
//   { id, code, type, walkIn, status, cancelled, date, callNumber,
//     customer: { name, phone }, address, landmark, note, servedBy,
//     items: [{ id, qty, name, unitPrice, lineTotal, options, image }],
//     subtotal, packCount, packPrice, packs, deliveryFee, discount, total,
//     payment: { online, channel, reference, cardLast4, cashReceived, change } }

const CANCELLED = new Set(["cancelled", "rejected", "delivery_failed"]);

const toReceipt = (raw) => {
  const images = new Map((menuCache ?? []).map((dish) => [dish.id, dish.image]));
  const total = nairaFromKobo(raw.totalKobo);
  const cashReceived =
    raw.payment?.amountReceivedKobo != null ? nairaFromKobo(raw.payment.amountReceivedKobo) : null;
  return {
    id: raw.code,
    code: `#${raw.code}`,
    type: raw.fulfilmentType,
    walkIn: raw.source === "walk_in_counter",
    status: raw.status,
    cancelled: CANCELLED.has(raw.status),
    date: raw.paidAt ?? raw.placedAt,
    callNumber: raw.callNumber,
    customer: { name: raw.customerName ?? "", phone: raw.phone ?? "" },
    address: formatAddress(raw.address),
    landmark: raw.address?.directions ?? "",
    note: raw.kitchenNote ?? "",
    servedBy: raw.servedBy?.name ?? null,
    items: raw.items.map((item, index) => ({
      id: `${raw.code}-${index}`,
      qty: item.quantity,
      name: item.name,
      unitPrice: nairaFromKobo(item.unitPriceKobo),
      lineTotal: nairaFromKobo(item.lineTotalKobo),
      options: picksText(item),
      image: images.get(item.menuItemId) ?? null,
    })),
    subtotal: nairaFromKobo(raw.subtotalKobo),
    packCount: raw.packCount,
    packPrice: nairaFromKobo(raw.packUnitFeeKobo),
    packs: nairaFromKobo(raw.packFeeKobo),
    deliveryFee: nairaFromKobo(raw.deliveryFeeKobo),
    discount: nairaFromKobo(raw.discountKobo),
    total,
    payment: raw.payment && {
      online: raw.payment.provider === "paystack",
      channel: raw.payment.channel,
      reference: raw.payment.reference,
      cardLast4: raw.payment.cardLast4,
      // Paystack's fee, which the customer pays on top of the total
      // (lib/receipt totalPaid). Null at the counter (and from an API without it).
      fees: raw.payment.feesKobo != null ? nairaFromKobo(raw.payment.feesKobo) : null,
      cashReceived,
      change: cashReceived != null ? Math.max(0, cashReceived - total) : null,
    },
  };
};

/** The receipt for a paid order, by its id ("ES-123456"). */
export const fetchReceipt = async (id) => {
  const raw = await apiRequest(`/kitchen/orders/${encodeURIComponent(id)}/receipt`);
  // Dish pictures for the digital receipt come from the menu; without it
  // the receipt still works, just with plain tiles.
  if (!menuCache) await fetchMenu().catch(() => {});
  return toReceipt(raw);
};

// ── Sales log (this device) ─────────────────────────────────────────────
//
// Until the API has sales over a range and by dish, Sales analytics reads
// the sales this device logged (lib/salesLog.js). Each board poll hands
// over the orders on the board: any not logged yet gets its receipt
// fetched once and saved as a sale; an order that leaves the board is
// fetched again, so a cancelled one drops out of the sales. Receipts are
// for admins and the attendant: for anyone else (403) logging stops.

const RECEIPT_RETRY_MS = 60000; // an order not paid yet is tried again after this
const saleLogging = { off: false, busy: false, waiting: new Map(), tried: new Map() };

const COUNTER_PAYMENT = { cash: "cash", bank_transfer: "transfer", card: "pos" };
const saleMethod = (payment) =>
  payment?.provider === "paystack" ? "online" : (COUNTER_PAYMENT[payment?.channel] ?? "cash");

const toSale = (raw) => ({
  code: raw.code,
  placedAt: raw.paidAt ?? raw.placedAt,
  type: raw.fulfilmentType,
  payment: saleMethod(raw.payment),
  items: raw.items.map((item) => ({
    // A custom plate isn't a sale of the dish it's filed under.
    dishId: (item.options ?? []).some((option) => option.groupLabel === PORTION_LABEL)
      ? CUSTOM_PLATE_ID
      : (item.menuItemId ?? null),
    name: item.name,
    category: (menuCache ?? []).find((dish) => dish.id === item.menuItemId)?.category ?? null,
    protein: (item.options ?? []).find((option) => /protein/i.test(option.groupLabel ?? ""))?.name ?? null,
    qty: item.quantity,
    price: nairaFromKobo(item.lineTotalKobo),
  })),
  packs: nairaFromKobo(raw.packFeeKobo ?? 0),
  deliveryFee: nairaFromKobo(raw.deliveryFeeKobo ?? 0),
  discount: nairaFromKobo(raw.discountKobo ?? 0),
  total: nairaFromKobo(raw.totalKobo),
  cancelled: CANCELLED.has(raw.status),
});

/** Logs the board's new orders (`codes`) and re-reads the ones that left it (`finished`). */
const logSales = (codes, finished = []) => {
  if (saleLogging.off) return;
  codes.forEach((code) => {
    if (!hasSale(code) && !saleLogging.waiting.has(code)) saleLogging.waiting.set(code, false);
  });
  finished.forEach((code) => saleLogging.waiting.set(code, true));
  if (saleLogging.busy || !saleLogging.waiting.size) return;
  saleLogging.busy = true;
  (async () => {
    if (!menuCache) await fetchMenu().catch(() => {});
    while (saleLogging.waiting.size && !saleLogging.off) {
      const [code, again] = saleLogging.waiting.entries().next().value;
      saleLogging.waiting.delete(code);
      const lastTry = saleLogging.tried.get(code);
      if (!again && lastTry && Date.now() - lastTry < RECEIPT_RETRY_MS) continue;
      saleLogging.tried.set(code, Date.now());
      try {
        const raw = await apiRequest(`/kitchen/orders/${encodeURIComponent(code)}/receipt`);
        saveSale(toSale(raw));
      } catch (error) {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          saleLogging.off = true;
        }
        // Anything else (not paid yet, offline): the next poll tries again.
      }
    }
  })().finally(() => {
    saleLogging.busy = false;
  });
};

// ── Menu ────────────────────────────────────────────────────────────────
//
// Admins read GET /admin/menu (archived items and categories included) and
// may change it; everyone else reads the public GET /menu. A dish:
//   { id, slug, name, description, category, categoryId, price, image,
//     badge, needsPack, stock: "in-stock" | "sold-out" | "hidden",
//     optionGroups, optionGroupIds, proteins, extras, proteinRule, sideRule }
// "hidden" is an archived item: it leaves the menu until it's restored.
//
// Plate options (e-sweet-backend: catalog module, plate-options research):
// the owner keeps a few shared groups, such as Protein (pick 1) and Sides
// (up to 3), each with its options and their add-on prices, and turns
// groups on for each dish. Marking Turkey sold out covers every dish.
//   optionGroups  the groups the dish offers, in order, without archived
//                 options: [{ id, slug, label, min, max,
//                 options: [{ id, name, price, stock }] }]
//                 (min 0 = optional, max null = no limit; price in naira,
//                 added to the dish's)
//   proteins      the Protein group's options, and `extras` every other
//                 group's, which is how the till and Overview read them;
//                 proteinRule and sideRule are their { min, max }.
// The till sends the picks' ids with each plate, and the API checks them
// against each group's min and max (OPTIONS_INVALID) and prices the plate.

// Category names for the dish form and the filters: the API's, once the
// menu has loaded (before that, the sample list).
export let MENU_CATEGORIES = CATEGORIES;
let categoryIds = new Map(); // name → id (admins only)
let menuCache = null;
let groupsCache = []; // admins: every option group, archived ones included

const stockOf = (item) => (item.archived ? "hidden" : item.soldOutToday ? "sold-out" : "in-stock");

// An option as the admin endpoints answer it (archived, soldOutToday) or as
// the public menu does (available).
const optionStockOf = (option) =>
  option.archived
    ? "hidden"
    : option.soldOutToday || option.available === false
      ? "sold-out"
      : "in-stock";

const bySortOrder = (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0);

const toOption = (option) => ({
  id: option.id,
  slug: option.slug ?? null,
  name: option.name,
  price: nairaFromKobo(option.priceKobo),
  sortOrder: option.sortOrder ?? 0,
  stock: optionStockOf(option),
});

const toGroup = (group) => ({
  id: group.id,
  slug: group.slug,
  label: group.label,
  min: group.min,
  max: group.max,
  archived: Boolean(group.archived),
  // Admins: every option, archived ones included. Public: on sale today.
  options: [...group.options].sort(bySortOrder).map(toOption),
  // Admins only: the dishes that offer this group.
  dishIds: group.menuItemIds ?? [],
});

/** Protein is the group customers pick their meat or fish from. */
export const isProteinGroup = (group) =>
  group.slug === "protein" || /protein/i.test(group.label ?? "");

// A group's { min, max }, or the combined rule of several (the till shows
// every non-protein group as one list of sides).
const ruleOf = (groups) =>
  groups.length
    ? {
        min: groups.reduce((sum, group) => sum + group.min, 0),
        max: groups.some((group) => group.max === null)
          ? null
          : groups.reduce((sum, group) => sum + group.max, 0),
      }
    : null;

// The dish's choices, from the groups it offers (in order).
export const withChoices = (dish, groups) => {
  const live = groups
    .filter((group) => !group.archived)
    .map(({ dishIds: _dishIds, archived: _archived, ...group }) => ({
      ...group,
      options: group.options.filter((option) => option.stock !== "hidden"),
    }));
  const protein = live.find(isProteinGroup) ?? null;
  const others = live.filter((group) => group !== protein);
  return {
    ...dish,
    optionGroups: live,
    optionGroupIds: live.map((group) => group.id),
    proteins: protein?.options ?? [],
    extras: others.flatMap((group) => group.options),
    proteinRule: protein ? { min: protein.min, max: protein.max } : null,
    sideRule: ruleOf(others),
  };
};

const toDish = (item, category) => ({
  id: item.id,
  slug: item.slug,
  name: item.name,
  description: item.description,
  category: category?.name ?? item.category ?? "Other",
  categoryId: item.categoryId ?? category?.id ?? null,
  price: nairaFromKobo(item.priceKobo),
  // One portion on another dish's plate; null: the same as `price`.
  extraPortionPrice:
    item.extraPortionPriceKobo == null ? null : nairaFromKobo(item.extraPortionPriceKobo),
  // Whether it can be a portion on a custom plate (lib/customPlate).
  customPlate: item.customPlate === true,
  // Older dishes may have a Drive share link saved; show the photo anyway.
  image: directPhotoLink(item.image),
  badge: item.badge,
  needsPack: item.needsPack ?? category?.name !== "Drinks",
  stock: stockOf(item),
});

// GET /admin/option-groups. An API from before plate options (404) has
// none, so the menu still loads there.
const loadOptionGroups = async () => {
  try {
    const { groups } = await apiRequest("/admin/option-groups");
    groupsCache = groups.map(toGroup);
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404)) throw error;
    groupsCache = [];
  }
  return groupsCache;
};

const loadAdminMenu = async () => {
  const [menu, groups] = await Promise.all([apiRequest("/admin/menu"), loadOptionGroups()]);
  const categories = [...menu.categories].sort((a, b) => a.sortOrder - b.sortOrder);
  const byId = new Map(categories.map((category) => [category.id, category]));
  categoryIds = new Map(categories.map((category) => [category.name, category.id]));
  MENU_CATEGORIES = categories.filter((category) => !category.archived).map((category) => category.name);
  return [...menu.items]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    // An archived category takes its items off the menu too.
    .map((item) => {
      const category = byId.get(item.categoryId);
      const dish = toDish(category?.archived ? { ...item, archived: true } : item, category);
      return withChoices(dish, orderGroups(groups.filter((group) => group.dishIds.includes(item.id))));
    });
};

const loadPublicMenu = async () => {
  const [menu] = await Promise.all([apiRequest("/menu"), fetchStore().catch(() => null)]);
  MENU_CATEGORIES = menu.categories.map((category) => category.name);
  return menu.categories.flatMap((category) =>
    category.items.map((item) =>
      withChoices(toDish(item, category), (item.optionGroups ?? []).map(toGroup)),
    ),
  );
};

// Only admins may read the admin menu; anyone else gets the public one
// (403 from the admin menu falls back to it).
let useAdminMenu = true;
export const fetchMenu = async () => {
  if (useAdminMenu) {
    try {
      menuCache = await loadAdminMenu();
      fetchStore().catch(() => {});
      return copy(menuCache);
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 403)) throw error;
      useAdminMenu = false;
    }
  }
  menuCache = await loadPublicMenu();
  return copy(menuCache);
};

// stock: "in-stock" | "sold-out" | "hidden". Sold out lasts until Lagos
// midnight. Hiding archives the item; showing it again restores it.
export const setDishStock = async (id, stock) => {
  const dish = menuCache?.find((entry) => entry.id === id);
  const path = `/admin/menu-items/${encodeURIComponent(id)}`;
  if (stock === "hidden") {
    await apiRequest(`${path}/archive`, { method: "POST" });
  } else {
    if (dish?.stock === "hidden") await apiRequest(`${path}/restore`, { method: "POST" });
    await apiRequest(`${path}/sold-out`, { method: stock === "sold-out" ? "PUT" : "DELETE" });
  }
  changed();
  return { ...(dish ?? { id }), stock };
};

export const MAX_CATEGORY_NAME = 60;

// Admins: adds a category (POST /admin/categories), last in the list. A new
// database (production at launch) has none, so the first dish needs one.
// Answers the category's name, now in MENU_CATEGORIES.
export const createCategory = async (name) => {
  const trimmed = name.trim();
  try {
    const { category } = await apiRequest("/admin/categories", {
      method: "POST",
      body: { name: trimmed, sortOrder: Math.min(categoryIds.size, 10_000) },
    });
    categoryIds.set(category.name, category.id);
    MENU_CATEGORIES = [...MENU_CATEGORIES.filter((entry) => entry !== category.name), category.name];
    changed();
    return category.name;
  } catch (error) {
    // CONFLICT: the slug is taken, by this name or an archived category's.
    if (error instanceof ApiError && error.code === "CONFLICT") {
      throw new ValidationError("category", error.message);
    }
    throw asValidation(error, { name: "category", slug: "category", sortOrder: "category" });
  }
};

// Admins: take-away packs on or off for every dish in a category. The API
// keeps the setting on each dish (needsPack), not on the category, so this
// changes the dishes that differ, one by one. Answers how many changed.
export const setCategoryNeedsPack = async (category, needsPack) => {
  const differ = (menuCache ?? []).filter(
    (dish) => dish.category === category && dish.needsPack !== needsPack,
  );
  try {
    for (const dish of differ) {
      await apiRequest(`/admin/menu-items/${encodeURIComponent(dish.id)}`, {
        method: "PATCH",
        body: { needsPack },
      });
    }
  } finally {
    // Some may have changed before one failed: show what's saved.
    if (differ.length) changed();
  }
  return differ.length;
};

// Admins: what one portion of a dish costs on another dish's plate at the
// till (naira), or null to charge the dish's own price.
export const setExtraPortionPrice = async (id, price) => {
  await apiRequest(`/admin/menu-items/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: { extraPortionPriceKobo: price === null ? null : koboFromNaira(price) },
  });
  changed();
};

// Adds a dish (no `id`) or saves changes to one. Stock and hiding go
// through setDishStock, its sides and proteins through setDishOptionGroups.
//   dish: { id?, name, description, category, price, image, needsPack? }
// `image` is an https link (uploads come later), or null for no photo.
export const saveDish = async (dish, { quiet = false } = {}) => {
  const name = dish.name.trim();
  if (!name) throw new ValidationError("name", "Add the dish name.");
  const categoryId = categoryIds.get(dish.category);
  if (!categoryId) throw new ValidationError("category", "Choose a category.");
  if (!Number.isInteger(dish.price) || dish.price <= 0) {
    throw new ValidationError("price", "Enter the price in naira.");
  }
  const image = directPhotoLink(dish.image?.trim()) || null;
  if (image && !image.startsWith("https://")) {
    throw new ValidationError("image", "Use a link that starts with https://.");
  }
  const body = {
    categoryId,
    name,
    description: dish.description.trim(),
    priceKobo: koboFromNaira(dish.price),
    image,
    ...(dish.needsPack !== undefined ? { needsPack: dish.needsPack } : {}),
  };
  try {
    // Both answer { item }.
    const { item } = dish.id
      ? await apiRequest(`/admin/menu-items/${encodeURIComponent(dish.id)}`, { method: "PATCH", body })
      : await apiRequest("/admin/menu-items", { method: "POST", body });
    if (!quiet) changed();
    return toDish(item, { id: categoryId, name: dish.category });
  } catch (error) {
    // CONFLICT is a name already on the menu, or a category that has been
    // archived since the menu loaded; the API's message says which.
    if (error instanceof ApiError && error.code === "CONFLICT") {
      throw new ValidationError(error.field === "categoryId" ? "category" : "name", error.message);
    }
    throw asValidation(error, { priceKobo: "price", categoryId: "category" });
  }
};

// ── Sides and proteins (plate options) ──────────────────────────────────
//
// Admins only: every route below is the admin's. Attendants and chefs see
// the groups through the public menu, read-only.

/** The categories whose dishes come as a plate with sides and a protein. */
export const PLATE_CATEGORIES = ["Rice & Pasta", "Swallow & Soup"];
const plateKey = (name) => (name ?? "").toLowerCase().replace(/\band\b/g, "&").replace(/[^a-z&]/g, "");
const PLATE_KEYS = new Set(PLATE_CATEGORIES.map(plateKey));
export const isPlateCategory = (name) => PLATE_KEYS.has(plateKey(name));

// Dishes that can share a plate at the till: jollof rice with an extra
// portion of spaghetti.
const EXTRA_PORTION_KEY = plateKey("Rice & Pasta");
export const takesExtraPortions = (name) => plateKey(name) === EXTRA_PORTION_KEY;

// The groups first offered, as the owner asked: one protein, up to 3 sides.
// Both rules can be changed afterwards.
export const STARTER_GROUPS = [
  { slug: "protein", label: "Protein", min: 1, max: 1 },
  { slug: "sides", label: "Sides", min: 0, max: 3 },
];

// Protein first, then the rest in the owner's list order: the order the
// customer sees them in.
const orderGroups = (groups) => {
  const order = new Map(groupsCache.map((group, index) => [group.id, index]));
  return [...groups].sort(
    (a, b) =>
      Number(isProteinGroup(b)) - Number(isProteinGroup(a)) ||
      (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0),
  );
};

/** Admins: every group with every option (archived ones included). */
export const fetchOptionGroups = async () => copy(await loadOptionGroups());

const groupPath = (id) => `/admin/option-groups/${encodeURIComponent(id)}`;
const optionPath = (id) => `/admin/options/${encodeURIComponent(id)}`;

// A name already used, as a field error, like the dish form's.
const asOptionError = (error, nameField = "name") => {
  if (error instanceof ApiError && error.code === "CONFLICT") {
    return new ValidationError(nameField, error.message);
  }
  return asValidation(error, { priceKobo: "price", label: "label" });
};

/** Creates the starter groups that are missing (by slug). */
export const setUpPlateGroups = async () => {
  const have = new Set(groupsCache.map((group) => group.slug));
  try {
    for (const group of STARTER_GROUPS) {
      if (!have.has(group.slug)) {
        await apiRequest("/admin/option-groups", { method: "POST", body: group });
      }
    }
  } finally {
    changed();
  }
};

/** A group's name and rule: { label?, min?, max? } (max null = no limit). */
export const saveOptionGroup = async (id, patch) => {
  try {
    const { group } = await apiRequest(groupPath(id), { method: "PATCH", body: patch });
    changed();
    return toGroup(group);
  } catch (error) {
    throw asOptionError(error, "label");
  }
};

/** Adds a choice to a group: { name, price } (naira, 0 for no extra cost). */
export const addOption = async (groupId, { name, price }) => {
  const group = groupsCache.find((entry) => entry.id === groupId);
  const sortOrder = Math.max(-1, ...(group?.options ?? []).map((option) => option.sortOrder)) + 1;
  try {
    const { option } = await apiRequest(`${groupPath(groupId)}/options`, {
      method: "POST",
      body: { name: name.trim(), priceKobo: koboFromNaira(price), sortOrder },
    });
    changed();
    return toOption(option);
  } catch (error) {
    throw asOptionError(error);
  }
};

/** Renames a choice or changes its price. Placed orders keep theirs. */
export const saveOption = async (id, { name, price }) => {
  try {
    const { option } = await apiRequest(optionPath(id), {
      method: "PATCH",
      body: { name: name.trim(), priceKobo: koboFromNaira(price) },
    });
    changed();
    return toOption(option);
  } catch (error) {
    throw asOptionError(error);
  }
};

// stock: "in-stock" | "sold-out" (until Lagos midnight, on every dish) |
// "hidden" (removed: archived, off every dish until it's restored).
export const setOptionStock = async (id, stock) => {
  const option = groupsCache.flatMap((group) => group.options).find((entry) => entry.id === id);
  if (stock === "hidden") {
    await apiRequest(`${optionPath(id)}/archive`, { method: "POST" });
  } else {
    if (option?.stock === "hidden") await apiRequest(`${optionPath(id)}/restore`, { method: "POST" });
    await apiRequest(`${optionPath(id)}/sold-out`, { method: stock === "sold-out" ? "PUT" : "DELETE" });
  }
  changed();
  return { ...(option ?? { id }), stock };
};

/** The groups a dish offers (replaces its list; [] takes them all off). */
export const setDishOptionGroups = async (dishId, groupIds, { quiet = false } = {}) => {
  const ordered = orderGroups(
    groupIds.map((id) => groupsCache.find((group) => group.id === id) ?? { id }),
  ).map((group) => group.id);
  try {
    await apiRequest(`/admin/menu-items/${encodeURIComponent(dishId)}/option-groups`, {
      method: "PUT",
      body: { groupIds: ordered },
    });
  } finally {
    if (!quiet) changed();
  }
};

// Turns one group on (or off) for several dishes, keeping their other
// groups. Resolves with how many dishes changed.
export const setGroupOnDishes = async (groupId, dishIds, on) => {
  let count = 0;
  try {
    for (const dishId of dishIds) {
      const current = groupsCache.filter((group) => group.dishIds.includes(dishId)).map((group) => group.id);
      if (current.includes(groupId) === on) continue;
      const next = on ? [...current, groupId] : current.filter((id) => id !== groupId);
      await setDishOptionGroups(dishId, next, { quiet: true });
      count += 1;
    }
  } finally {
    changed();
  }
  return count;
};

// ── Today's money ───────────────────────────────────────────────────────

/** Admin: the owner's totals for one Lagos day (YYYY-MM-DD, today if left out). */
export const fetchDailyReport = async (date = lagosToday()) => {
  const report = await apiRequest(`/admin/reports/daily?date=${encodeURIComponent(date)}`);
  return {
    date: report.date,
    orders: report.orders,
    revenue: nairaFromKobo(report.revenueKobo),
    subtotal: nairaFromKobo(report.subtotalKobo),
    packFees: nairaFromKobo(report.packFeeKobo),
    deliveryFees: nairaFromKobo(report.deliveryFeeKobo),
    discounts: nairaFromKobo(report.discountKobo),
    refunds: { count: report.refunds.count, total: nairaFromKobo(report.refunds.totalKobo) },
    byFulfilment: report.byFulfilment.map((row) => ({ ...row, revenue: nairaFromKobo(row.revenueKobo) })),
    bySource: report.bySource.map((row) => ({ ...row, revenue: nairaFromKobo(row.revenueKobo) })),
    byPaymentChannel: report.byPaymentChannel.map((row) => ({
      ...row,
      revenue: nairaFromKobo(row.revenueKobo),
      received: nairaFromKobo(row.receivedKobo),
    })),
    unsentAlerts: report.unsentAlerts,
  };
};

// ── Stand-in: customers ─────────────────────────────────────────────────
// No customer endpoints for staff yet. Sample customers and their sample
// orders (src/data/people.js, src/data/orders.js).

const sample = {
  menu: structuredClone(MENU),
  orders: structuredClone(ORDERS),
  customers: structuredClone(CUSTOMERS),
  team: structuredClone(TEAM),
  riders: structuredClone(RIDERS),
};

export const fetchCustomers = () => simulateRequest(() => copy(sample.customers));

export const fetchCustomer = (id) =>
  simulateRequest(() => {
    const customer = findOrThrow(sample.customers, id, "Customer");
    const orders = sample.orders.filter((order) => order.customerId === id);
    return copy({ ...customer, recentOrders: orders });
  });

/** The sample orders behind the sample customers. */
export const fetchSampleOrders = () => simulateRequest(() => copy(sample.orders));

// For the component kit (/kit): sample data its buttons can change without
// touching the real kitchen.
export const fetchSampleMenu = () => simulateRequest(() => copy(sample.menu));
export const updateSampleOrderStatus = (id, status) =>
  simulateRequest(() => {
    const order = findOrThrow(sample.orders, id, "Order");
    order.status = status;
    order.history.push({ status, at: new Date().toISOString() });
    changed();
    return copy(order);
  }, 300);
export const setSampleDishStock = (id, stock) =>
  simulateRequest(() => {
    const dish = findOrThrow(sample.menu, id, "Dish");
    dish.stock = stock;
    changed();
    return copy(dish);
  }, 300);

// ── Team & roles ────────────────────────────────────────────────────────
// Invites are real (POST /staff/invites). The API has no team list yet, so
// the list is the sample team plus everyone invited from this tab; role
// changes and removals stay on the sample list.
//
// person = { id, name, email, phone, role, status: "Active" | "Invited", lastSeen }

const driverAsPerson = (rider) => ({
  id: rider.id,
  name: rider.name,
  email: rider.email ?? "",
  phone: rider.phone,
  role: "driver",
  status: rider.invited ? "Invited" : "Active",
  lastSeen: rider.invited ? "Not joined yet" : rider.online ? "Online now" : "Offline",
});

const everyone = () => [...sample.team, ...sample.riders.map(driverAsPerson)];

export const fetchPeople = () => simulateRequest(() => copy(everyone()));

export const fetchTeam = () => simulateRequest(() => copy(sample.team));

let personCount = 0;
const newPersonId = (role) => {
  personCount += 1;
  return `${role === "driver" ? "r" : "t"}-new-${personCount}`;
};

const storePerson = ({ id, name, email, phone, role, status, lastSeen }) => {
  if (role === "driver") {
    sample.riders.push({ id, name, email, phone, bike: "", online: false, invited: status === "Invited" });
  } else {
    sample.team.push({ id, name, email, phone, role, status, lastSeen });
  }
};

const takePerson = (id) => {
  const teamIndex = sample.team.findIndex((p) => p.id === id);
  if (teamIndex !== -1) return sample.team.splice(teamIndex, 1)[0];
  const riderIndex = sample.riders.findIndex((r) => r.id === id);
  if (riderIndex !== -1) return driverAsPerson(sample.riders.splice(riderIndex, 1)[0]);
  throw new NotFoundError("Team member");
};

// Invites an email as a chef, attendant or driver (POST /staff/invites).
// The API sends no email: it returns a link, valid 48 hours, which the
// admin passes on (WhatsApp, say). Inviting the same email again replaces
// the old link. Admins can't be invited (the API refuses the role).
// Resolves with { person, link }.
export const inviteTeamMember = async ({ name, email, role }) => {
  let answer;
  try {
    answer = await apiRequest("/staff/invites", {
      method: "POST",
      body: { email: email.trim(), role },
    });
  } catch (error) {
    if (error instanceof ApiError && error.code === "EMAIL_TAKEN") {
      throw new ValidationError("email", "This email already has a staff account.");
    }
    if (error instanceof ApiError && error.status === 403 && error.field === "role") {
      throw new ValidationError("role", "Admins can't be invited here. Ask the developers to add one.");
    }
    throw asValidation(error);
  }
  const existing = everyone().find((p) => p.email && p.email.toLowerCase() === answer.invite.email.toLowerCase());
  if (existing) takePerson(existing.id);
  const person = {
    id: existing?.id ?? newPersonId(role),
    name: name?.trim() || answer.invite.email,
    email: answer.invite.email,
    phone: "",
    role: answer.invite.role,
    status: "Invited",
    lastSeen: "Not joined yet",
    inviteExpiresAt: answer.invite.expiresAt,
  };
  storePerson(person);
  changed();
  return { person: copy(person), token: answer.token };
};

// A new invite to the same email (the old link stops working).
export const resendInvite = async (id) => {
  const person = everyone().find((p) => p.id === id);
  if (!person) throw new NotFoundError("Team member");
  if (!person.email) throw new ValidationError("email", "Add their email first.");
  return inviteTeamMember({ name: person.name, email: person.email, role: person.role });
};

// A change the team rules don't allow. `message` is shown as it is.
export class TeamRuleError extends Error {
  constructor(message) {
    super(message);
    this.name = "TeamRuleError";
  }
}

export class PhoneInUseError extends Error {
  constructor(name) {
    super(`This number is already used by ${name}`);
    this.name = "PhoneInUseError";
  }
}

const findPerson = (id) => {
  const person = everyone().find((p) => p.id === id);
  if (!person) throw new NotFoundError("Team member");
  return person;
};

const checkTeamChange = (person, { byId, role, removing = false }) => {
  if (person.id === byId) {
    if (removing) throw new TeamRuleError("You can't remove yourself. Ask another admin.");
    if (role !== person.role) throw new TeamRuleError("You can't change your own role. Ask another admin.");
  }
  const losesAdmin = person.role === "admin" && person.status === "Active" && (removing || role !== "admin");
  const otherAdmins = everyone().filter((p) => p.role === "admin" && p.status === "Active" && p.id !== person.id);
  if (losesAdmin && otherAdmins.length === 0) {
    throw new TeamRuleError("This is the only admin. Make someone else admin first.");
  }
};

// Stand-in: the API can't change roles or remove staff yet.
export const updateTeamMember = (id, { name, email, phone, role }, { byId } = {}) =>
  simulateRequest(() => {
    const current = findPerson(id);
    checkTeamChange(current, { byId, role });
    const before = takePerson(id);
    const keepId = (before.role === "driver") === (role === "driver");
    const person = {
      ...before,
      id: keepId ? id : newPersonId(role),
      name: name.trim(),
      email: (email ?? before.email ?? "").trim(),
      phone: (phone ?? before.phone ?? "").trim(),
      role,
    };
    storePerson(person);
    changed();
    return copy(person);
  }, 400);

export const removeTeamMember = (id, { byId } = {}) =>
  simulateRequest(() => {
    const current = findPerson(id);
    checkTeamChange(current, { byId, removing: true });
    const person = takePerson(id);
    changed();
    return copy(person);
  }, 400);

// ── Drivers ─────────────────────────────────────────────────────────────
// The API has no driver list, online status or locations yet: a delivery
// goes to whichever driver taps "Picked up" (out-for-delivery). So the
// dispatch panel has no drivers to show, and the driver app works from the
// board: deliveries that are ready, and the ones this driver is carrying
// (the board hides other drivers' deliveries once they've left).

export const fetchRiders = async () => [];

// Drivers' online switch lives on this device for now.
const driverOnline = new Map();
const deliveredToday = new Map();

const QUEUE_ORDER = { "On the way": 0, "Ready for dispatch": 1 };

// Everything the driver app shows for the signed-in driver:
//   rider     { id, name, online, status, deliveredToday }
//   current   the delivery to work on now (on the way, else the first one
//             ready at the kitchen), or null
//   next      the rest, soonest first
export const fetchRiderDay = async (driver) => {
  startBoardPolling();
  const orders = await loadBoard();
  const queue = orders
    .filter((order) => order.type === "delivery" && order.status in QUEUE_ORDER)
    .sort(
      (a, b) =>
        QUEUE_ORDER[a.status] - QUEUE_ORDER[b.status] || Date.parse(a.placedAt) - Date.parse(b.placedAt),
    );
  const current = queue[0] ?? null;
  const online = driverOnline.get(driver.id) ?? true;
  return copy({
    rider: {
      id: driver.id,
      name: driver.name,
      online,
      status: !online ? "Offline" : current?.status === "On the way" ? "On the way" : "Available",
      deliveredToday: deliveredToday.get(driver.id) ?? 0,
    },
    current,
    next: queue.slice(1),
  });
};

export const setRiderOnline = async (riderId, online) => {
  driverOnline.set(riderId, online);
  changed();
  return { id: riderId, online };
};

// Reasons a driver can give for "Couldn't deliver". Staff see the reason;
// the customer gets the API's fixed message.
export const DELIVERY_FAILED_REASONS = [
  "Customer not answering",
  "Wrong or unclear address",
  "Customer refused the order",
  "Bike or road problem",
];

/** The driver couldn't deliver an order they're carrying (delivery-failed). */
export const markDeliveryFailed = (orderId, reason) => move(orderId, "delivery-failed", { reason });

/** Counts a delivery this driver finished on this device. */
export const markDelivered = async (driverId, orderId) => {
  const order = await updateOrderStatus(orderId, "Completed");
  deliveredToday.set(driverId, (deliveredToday.get(driverId) ?? 0) + 1);
  return order;
};

// ── Stand-in: live driver locations ─────────────────────────────────────
// Sample positions for the sample drivers on Team & roles' map pages.

const LOCATION_TICK_MS = 3000;

const minutesAgoIso = (minutes) => new Date(Date.now() - minutes * 60000).toISOString();

const fixes = Object.fromEntries(
  Object.entries(RIDER_START).map(([riderId, start]) => [
    riderId,
    { riderId, lat: start.lat, lng: start.lng, at: minutesAgoIso(start.minutesAgo) },
  ]),
);

const locationWatchers = new Set();

// Calls `onUpdate(fixes)` straight away and then whenever positions change.
// Returns a function that stops watching. With no live drivers from the
// API, nothing moves.
export const watchRiderLocations = (onUpdate) => {
  locationWatchers.add(onUpdate);
  onUpdate(copy(Object.values(fixes)));
  const timer = setInterval(() => onUpdate(copy(Object.values(fixes))), LOCATION_TICK_MS * 10);
  return () => {
    locationWatchers.delete(onUpdate);
    clearInterval(timer);
  };
};

// ── Sales analytics ─────────────────────────────────────────────────────
// The API has one day's totals (fetchDailyReport), not sales over a range
// or by product. Until it does, the page reads the sales this device logged
// (see "Sales log" above); with SALES_ON_DEVICE off, the sample history
// (src/data/sales.js), as in the design review.
export const SALES_ON_DEVICE = true;

// A custom range is up to 31 days, inside the history we keep.
export const MAX_CUSTOM_DAYS = 31;

const checkSalesRange = ({ range, from, to }) => {
  if (range !== "custom") return;
  if (!from || !to) throw new ValidationError("range", "Pick a start and an end date.");
  const start = parseDay(from);
  const end = parseDay(to);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const oldest = new Date(today);
  oldest.setDate(oldest.getDate() - (HISTORY_DAYS - MAX_CUSTOM_DAYS));
  if (end < start) throw new ValidationError("range", "The end date is before the start date.");
  if (end > today) throw new ValidationError("range", "The end date can't be after today.");
  if (start < oldest) throw new ValidationError("range", "Sales history goes back 3 months.");
  if ((end - start) / 86400000 + 1 > MAX_CUSTOM_DAYS)
    throw new ValidationError("range", `Pick up to ${MAX_CUSTOM_DAYS} days.`);
};

const salesFor = (params) => {
  checkSalesRange(params);
  const period = periodFor(params);
  const between = SALES_ON_DEVICE ? loggedSalesBetween : salesBetween;
  return {
    period,
    orders: between(period.start, period.until),
    previousOrders: between(period.previousStart, period.previousUntil),
  };
};

// The live menu's dishes and categories, so the dishes and categories in
// the report are the ones on sale (archived dishes only if they sold).
const salesMenu = async () => {
  if (!menuCache) await fetchMenu().catch(() => {});
  return menuCache ? { dishes: menuCache, categories: MENU_CATEGORIES } : undefined;
};

const deviceReport = async (params) => {
  const menu = await salesMenu();
  const { period, orders, previousOrders } = salesFor(params);
  return { period, orders, report: buildSalesReport(period, orders, previousOrders, menu) };
};

// Daily reports for a list of Lagos days, a few at a time. A day that's
// over is kept for a while, so changing the range doesn't ask again;
// today is always asked for.
const DAILY_KEEP_MS = 10 * 60 * 1000;
const DAILY_AT_ONCE = 6;
const dailyKept = new Map(); // "2026-12-21" → { at, report }

const dailyReports = async (keys) => {
  const today = lagosToday();
  const answers = new Map();
  const wanted = [];
  keys.forEach((key) => {
    const kept = dailyKept.get(key);
    if (kept && key < today && Date.now() - kept.at < DAILY_KEEP_MS) answers.set(key, kept.report);
    else if (!wanted.includes(key)) wanted.push(key);
  });
  for (let index = 0; index < wanted.length; index += DAILY_AT_ONCE) {
    const batch = wanted.slice(index, index + DAILY_AT_ONCE);
    const reports = await Promise.all(batch.map((key) => fetchDailyReport(key)));
    batch.forEach((key, at) => {
      answers.set(key, reports[at]);
      if (key < today) dailyKept.set(key, { at: Date.now(), report: reports[at] });
    });
  }
  return keys.map((key) => answers.get(key));
};

// The server's side of the report: every order, a day at a time.
const serverReport = async (period) => {
  const keys = periodDayKeys(period.start, period.days);
  const previousKeys = periodDayKeys(period.previousStart, period.days);
  const reports = await dailyReports([...keys, ...previousKeys]);
  return serverSales(reports.slice(0, keys.length), reports.slice(keys.length), lagosToday());
};

// The device's report, with the server's totals, days and payment methods
// over it when they can be read. Answers { report, orders } (the device's
// orders, for the export).
const salesReportFor = async (params) => {
  const { period, orders, report } = await deviceReport(params);
  const device = { since: logStartedAt(), deviceOrders: orders.length };
  let server = null;
  try {
    server = await serverReport(period);
  } catch {
    // Offline or the API failing: the device's numbers alone, as before.
  }
  if (!server) {
    const serverToday =
      params.range === "today" ? await fetchDailyReport().catch(() => null) : null;
    return {
      orders,
      report: {
        ...report,
        ...device,
        source: "device",
        serverToday: serverToday && { orders: serverToday.orders, revenue: serverToday.revenue },
      },
    };
  }
  const { changeDays, ...fromServer } = server;
  return { orders, report: { ...report, ...fromServer, ...device, changeDays, source: "server" } };
};

// params: { range: "today" | "7d" | "30d" | "custom", from, to }
// The report carries `source`:
//   "server"  the totals, byDay and payments are the API's daily reports
//             (every order); byHour, categories and products are this
//             device's log (`deviceOrders` orders, logged `since`).
//             changeDays: how many days are over, which the change covers.
//   "device"  all from this device's log (the API couldn't be read); for
//             today, `serverToday` is the API's count and revenue or null.
//   "sample"  the sample history (SALES_ON_DEVICE off).
export const fetchSalesReport = async (params) => {
  if (!SALES_ON_DEVICE) {
    return simulateRequest(() => {
      const { period, orders, previousOrders } = salesFor(params);
      return { ...buildSalesReport(period, orders, previousOrders), source: "sample" };
    });
  }
  return (await salesReportFor(params)).report;
};

export const fetchSalesExport = async (params) => {
  if (!SALES_ON_DEVICE) {
    return simulateRequest(() => {
      const { period, orders, previousOrders } = salesFor(params);
      return { report: buildSalesReport(period, orders, previousOrders), rows: exportRows(orders) };
    }, 2200);
  }
  const { orders, report } = await salesReportFor(params);
  return { report, rows: exportRows(orders) };
};
