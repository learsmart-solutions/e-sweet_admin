import { simulateRequest } from "./request";
import { CATEGORIES, MENU } from "../data/menu";
import { ORDERS, PACK_PRICE } from "../data/orders";

// Take-away pack price, so pages can show "Take-away packs (3 × ₦200)".
export { PACK_PRICE };
import { CUSTOMERS, RIDERS, TEAM } from "../data/people";
import { ADDRESS_POINTS, KITCHEN, RIDER_START } from "../data/places";
import { inKitchen } from "./kitchen";
import { HISTORY_DAYS, salesBetween } from "../data/sales";
import { buildSalesReport, exportRows, parseDay, periodFor } from "./salesReport";

// Where the kitchen is, for the dispatch map.
export const KITCHEN_LOCATION = KITCHEN;

// Stand-in API. Every page reads and changes data through these functions
// only, so when Olamide's API is ready we swap the insides of this file
// and the pages don't change.
//
// Each call waits a moment and fails with OfflineError when the device is
// offline, like a real request. Changes live in memory until the page is
// reloaded. Anything that changes data tells subscribers, so every open
// page (and the sidebar count) updates; useRequest does this for you.

// Delivery orders carry their drop-off pin (`dropOff: { lat, lng }`), as the
// real API should from the checkout map. Unknown sample addresses fall back
// to a point near the kitchen.
const withDropOff = (order) =>
  order.type === "delivery"
    ? { ...order, dropOff: ADDRESS_POINTS[order.address] ?? { lat: KITCHEN.lat + 0.004, lng: KITCHEN.lng + 0.004 } }
    : order;

const db = {
  orders: structuredClone(ORDERS).map(withDropOff),
  menu: structuredClone(MENU),
  customers: structuredClone(CUSTOMERS),
  team: structuredClone(TEAM),
  riders: structuredClone(RIDERS),
};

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

// Hand out copies so pages can't change the "server" data by accident.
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

// ── Orders ──────────────────────────────────────────────────────────────

export const fetchOrders = () => simulateRequest(() => copy(db.orders));

export const fetchOrder = (id) =>
  simulateRequest(() => copy(findOrThrow(db.orders, id, "Order")));

// Moves an order to `status` and records it on the timeline. Opening or
// acting on an order also clears its NEW tag.
export const updateOrderStatus = (id, status) =>
  simulateRequest(() => {
    const order = findOrThrow(db.orders, id, "Order");
    order.status = status;
    order.isNew = false;
    order.history.push({ status, at: new Date().toISOString() });
    changed();
    return copy(order);
  }, 400);

// ── Kitchen (chef) ──────────────────────────────────────────────────────

// Synchronous, for the red count on Kitchen orders in the sidebar.
export const countToCook = () => db.orders.filter(inKitchen).length;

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

// The chef's Ready button (Figma Part 6): moves the order to Ready for
// dispatch / Ready for pickup, so it shows as ready on the attendant's
// Live orders and, for pickups, on the Pickup queue.
export const markOrderReady = (id) =>
  simulateRequest(() => {
    const order = findOrThrow(db.orders, id, "Order");
    if (!inKitchen(order)) throw new AlreadyReadyError(order);
    order.status = order.type === "delivery" ? "Ready for dispatch" : "Ready for pickup";
    order.history.push({ status: order.status, at: new Date().toISOString(), by: "chef" });
    changed();
    return copy(order);
  }, 400);

// "Send to kitchen": the order stays Pending (a Scheduled one becomes
// Pending) and waits for the chef to mark it ready.
export const sendToKitchen = (id) =>
  simulateRequest(() => {
    const order = findOrThrow(db.orders, id, "Order");
    const at = new Date().toISOString();
    order.status = "Pending";
    order.isNew = false;
    order.sentToKitchenAt = at;
    order.history.push({ status: "Sent to kitchen", at });
    changed();
    return copy(order);
  }, 400);

// Cancels an order. `reason` is what the customer is told on WhatsApp
// ("Item sold out", "Kitchen closing", "Customer asked").
export const cancelOrder = (id, reason) =>
  simulateRequest(() => {
    const order = findOrThrow(db.orders, id, "Order");
    order.status = "Cancelled";
    order.isNew = false;
    order.cancelReason = reason;
    order.history.push({ status: "Cancelled", at: new Date().toISOString() });
    changed();
    return copy(order);
  }, 400);

export const markOrderSeen = (id) =>
  simulateRequest(() => {
    const order = findOrThrow(db.orders, id, "Order");
    if (order.isNew) {
      order.isNew = false;
      changed();
    }
    return copy(order);
  }, 0);

export const assignRider = (orderId, riderId) =>
  simulateRequest(() => {
    const order = findOrThrow(db.orders, orderId, "Order");
    findOrThrow(db.riders, riderId, "Driver");
    order.riderId = riderId;
    changed();
    return copy(order);
  }, 400);

// Synchronous, for the sidebar's red count.
export const countPendingOrders = () =>
  db.orders.filter((order) => order.status === "Pending").length;

// ── Pickup counter (walk-ins) ───────────────────────────────────────────

const pad = (n) => String(n).padStart(3, "0");

// The number the next walk-in ticket will get ("032"). Synchronous so the
// till can show "Ticket #W-032" before the order is placed; the real API
// should hand out the number when the order is created.
export const nextTicketNumber = () => {
  const used = db.orders
    .filter((order) => order.walkIn)
    .map((order) => Number(order.ticketNumber));
  return pad(Math.max(0, ...used) + 1);
};

// Places a walk-in order from the counter. It's paid at the window, so it
// goes straight to the kitchen and shows on Live orders as
// "Pickup · Walk-in" until the chef marks it ready.
//
//   items    [{ qty, name, options, price }]  price = line total
//   packs    number of take-away packs
//   payment  { method: "cash" | "transfer" | "pos", received?, change? }
export class NotEnoughCashError extends Error {
  constructor(short) {
    super(`Cash received is ₦${short.toLocaleString("en-NG")} short of the total`);
    this.name = "NotEnoughCashError";
  }
}

export const createWalkInOrder = ({ customer, items, packs, note, payment }) =>
  simulateRequest(() => {
    const subtotal = items.reduce((sum, item) => sum + item.price, 0);
    const packsTotal = packs * PACK_PRICE;
    const total = subtotal + packsTotal;
    // The till checks this too, but the server has the last word: cash must
    // cover the total, and the change is worked out here, not trusted.
    if (payment.method === "cash" && !((payment.received ?? 0) >= total)) {
      throw new NotEnoughCashError(total - (payment.received ?? 0));
    }
    const ticketNumber = nextTicketNumber();
    const id = `W-${ticketNumber}`;
    const at = new Date().toISOString();
    const order = {
      id,
      code: `#${id}`,
      ticketNumber,
      walkIn: true,
      type: "pickup",
      status: "Pending",
      isNew: false,
      placedAt: at,
      sentToKitchenAt: at,
      customerId: null,
      customer: {
        name: customer.name?.trim() || "Walk-in",
        phone: customer.phone?.trim() || "",
      },
      items: items.map((item, index) => ({ id: `${id}-${index}`, ...item })),
      note: note ?? "",
      payment: "Paid at counter",
      paymentMethod: payment.method,
      cashReceived: payment.method === "cash" ? payment.received : null,
      change: payment.method === "cash" ? payment.received - total : null,
      subtotal,
      packs: packsTotal,
      deliveryFee: 0,
      total,
      riderId: null,
      history: [
        { status: "Placed", at },
        { status: "Sent to kitchen", at },
      ],
    };
    db.orders.unshift(order);
    changed();
    return copy(order);
  }, 500);

// ── Menu ────────────────────────────────────────────────────────────────

export const fetchMenu = () => simulateRequest(() => copy(db.menu));

// stock: "in-stock" | "sold-out" | "hidden"
export const setDishStock = (id, stock) =>
  simulateRequest(() => {
    const dish = findOrThrow(db.menu, id, "Dish");
    dish.stock = stock;
    changed();
    return copy(dish);
  }, 300);

export const MENU_CATEGORIES = CATEGORIES;

// A field the server refused, so the page can show it by that field.
export class ValidationError extends Error {
  constructor(field, message) {
    super(message);
    this.name = "ValidationError";
    this.field = field;
  }
}

// A protein or extra running out (chicken, coleslaw). Every dish that
// offers it keeps selling with its other choices; customers just can't pick
// this one. stock: "in-stock" | "sold-out". An option with no `stock` is in
// stock. Returns how many dishes offer it.
export const setOptionStock = (optionId, stock) =>
  simulateRequest(() => {
    let dishes = 0;
    db.menu.forEach((dish) => {
      const matches = [...(dish.proteins ?? []), ...(dish.extras ?? [])].filter(
        (option) => option.id === optionId,
      );
      if (matches.length) dishes += 1;
      matches.forEach((option) => {
        option.stock = stock;
      });
    });
    if (!dishes) throw new NotFoundError("Choice");
    changed();
    return dishes;
  }, 300);

const slugify = (text) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "dish";

const uniqueDishId = (name) => {
  const base = slugify(name);
  let id = base;
  for (let n = 2; db.menu.some((dish) => dish.id === id); n += 1) id = `${base}-${n}`;
  return id;
};

// Option ids are shared across dishes (setOptionStock sells out every
// dish's copy), so a new one must not match any protein or extra already
// on the menu, in either list. `taken` also holds ids given out in this save.
const uniqueOptionId = (name, taken) => {
  const base = slugify(name);
  let id = base;
  for (let n = 2; taken.has(id); n += 1) id = `${base}-${n}`;
  taken.add(id);
  return id;
};

// Adds a dish (no `id`) or saves changes to one. Stock and hiding go
// through setDishStock; new dishes start in stock.
//   dish: { id?, name, description, category, price, image, proteins, extras }
//   proteins / extras: [{ id?, name, price, stock? }]
// An option with no id is new and gets one no other option uses; send an
// existing option's id to reuse it (same stock across dishes).
// The real API should check the same things (and upload `image` to
// storage; here it's whatever URL the page gives, e.g. a picked file).
export const saveDish = (dish) =>
  simulateRequest(() => {
    const name = dish.name.trim();
    if (!name) throw new ValidationError("name", "Add the dish name.");
    if (!CATEGORIES.includes(dish.category)) {
      throw new ValidationError("category", "Choose a category.");
    }
    if (!Number.isInteger(dish.price) || dish.price <= 0) {
      throw new ValidationError("price", "Enter the price in naira.");
    }
    const taken = new Set(
      [...db.menu, dish]
        .flatMap((entry) => [...(entry.proteins ?? []), ...(entry.extras ?? [])])
        .map((option) => option.id)
        .filter(Boolean),
    );
    const clean = (options = []) =>
      options.map((option) => ({
        id: option.id || uniqueOptionId(option.name.trim(), taken),
        name: option.name.trim(),
        price: option.price,
        stock: option.stock ?? "in-stock",
      }));
    const fields = {
      name,
      description: dish.description.trim(),
      category: dish.category,
      price: dish.price,
      image: dish.image,
      proteins: clean(dish.proteins),
      extras: clean(dish.extras),
    };

    if (dish.id) {
      const existing = findOrThrow(db.menu, dish.id, "Dish");
      Object.assign(existing, fields);
      changed();
      return copy(existing);
    }
    const created = { id: uniqueDishId(name), stock: "in-stock", ...fields };
    db.menu.push(created);
    changed();
    return copy(created);
  }, 500);

// ── People ──────────────────────────────────────────────────────────────

export const fetchCustomers = () => simulateRequest(() => copy(db.customers));

export const fetchCustomer = (id) =>
  simulateRequest(() => {
    const customer = findOrThrow(db.customers, id, "Customer");
    const orders = db.orders.filter((order) => order.customerId === id);
    return copy({ ...customer, recentOrders: orders });
  });

export const fetchTeam = () => simulateRequest(() => copy(db.team));

// ── Team & roles ────────────────────────────────────────────────────────

// Everyone who can log in: the team (admin, attendant, chef) and the
// drivers, who live in `riders` until the backend renames it.
// person = { id, name, phone, role, status: "Active" | "Invited", lastSeen }
const driverAsPerson = (rider) => ({
  id: rider.id,
  name: rider.name,
  phone: rider.phone,
  role: "driver",
  status: rider.invited ? "Invited" : "Active",
  lastSeen: rider.invited ? "Not joined yet" : rider.online ? "Online now" : "Offline",
});

const everyone = () => [...db.team, ...db.riders.map(driverAsPerson)];

export const fetchPeople = () => simulateRequest(() => copy(everyone()));

// For the stand-in log in (auth.js), which wraps its own requests. Phones
// are national digits without the 0, like auth.js: "8000000201".
const national = (phone) => digits(phone).replace(/^234(?=\d{10})/, "").replace(/^0/, "");
export const personByPhone = (phone) => {
  const person = everyone().find((p) => national(p.phone) === phone);
  return person ? copy(person) : null;
};
export const personById = (id) => {
  const person = everyone().find((p) => p.id === id);
  return person ? copy(person) : null;
};

// Setting a password from the invite SMS makes an invited person Active.
export const markJoined = (id) => {
  const member = db.team.find((p) => p.id === id);
  const rider = db.riders.find((r) => r.id === id);
  if (member) Object.assign(member, { status: "Active", lastSeen: "Online now" });
  if (rider) rider.invited = false;
  if (member || rider) changed();
};

export class PhoneInUseError extends Error {
  constructor(name) {
    super(`This number is already used by ${name}`);
    this.name = "PhoneInUseError";
  }
}

const checkPhoneFree = (phone, exceptId) => {
  const clash = everyone().find((p) => p.id !== exceptId && digits(p.phone) === digits(phone));
  if (clash) throw new PhoneInUseError(clash.name);
};

let personCount = 0;
const newPersonId = (role) => {
  personCount += 1;
  return `${role === "driver" ? "r" : "t"}-new-${personCount}`;
};

// Drivers are stored as riders; everyone else in the team list.
const storePerson = ({ id, name, phone, role, status, lastSeen }) => {
  if (role === "driver") {
    db.riders.push({ id, name, phone, bike: "", online: false, invited: status === "Invited" });
  } else {
    db.team.push({ id, name, phone, role, status, lastSeen });
  }
};

const takePerson = (id) => {
  const teamIndex = db.team.findIndex((p) => p.id === id);
  if (teamIndex !== -1) return db.team.splice(teamIndex, 1)[0];
  const riderIndex = db.riders.findIndex((r) => r.id === id);
  if (riderIndex !== -1) return driverAsPerson(db.riders.splice(riderIndex, 1)[0]);
  throw new NotFoundError("Team member");
};

// Sends an SMS with a link to set a password (48 hours). Stand-in: just
// adds them as Invited.
export const inviteTeamMember = ({ name, phone, role }) =>
  simulateRequest(() => {
    checkPhoneFree(phone);
    const person = { id: newPersonId(role), name: name.trim(), phone: phone.trim(), role, status: "Invited", lastSeen: "Not joined yet" };
    storePerson(person);
    changed();
    return copy(person);
  }, 500);

export const resendInvite = (id) =>
  simulateRequest(() => {
    const person = everyone().find((p) => p.id === id);
    if (!person) throw new NotFoundError("Team member");
    return copy(person);
  }, 400);

// A change the team rules don't allow. `message` is shown to the admin as
// it is, e.g. "Musa I. is delivering #ES-1043. Remove them once it's
// delivered."
export class TeamRuleError extends Error {
  constructor(message) {
    super(message);
    this.name = "TeamRuleError";
  }
}

const findPerson = (id) => {
  const person = everyone().find((p) => p.id === id);
  if (!person) throw new NotFoundError("Team member");
  return person;
};

// The rules the page also shows, checked here too so the real API can't be
// talked past them. `byId` is the signed-in admin's id.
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

// A driver who's out with an order can't stop being a driver until it's
// delivered: the order would be left with nobody to deliver it.
const checkNotDelivering = (person) => {
  const delivering = db.orders.find((order) => order.riderId === person.id && order.status === "On the way");
  if (delivering) {
    throw new TeamRuleError(`${person.name} is delivering ${delivering.code}. Wait until it's delivered.`);
  }
};

// Their queued deliveries go back to "no driver" so someone else can take them.
const releaseQueuedDeliveries = (riderId) => {
  db.orders.forEach((order) => {
    if (order.riderId === riderId && order.status !== "Completed" && order.status !== "Cancelled") {
      order.riderId = null;
    }
  });
};

// Changing role between the team and driver moves them across (the
// backend keeps team members and drivers apart, so they get a new id). A
// driver made attendant gives up their queued deliveries. The real API ends
// their sessions, so they log in again and land on their new home.
export const updateTeamMember = (id, { name, phone, role }, { byId } = {}) =>
  simulateRequest(() => {
    const current = findPerson(id);
    checkTeamChange(current, { byId, role });
    const leavesDriving = current.role === "driver" && role !== "driver";
    if (leavesDriving) checkNotDelivering(current);
    checkPhoneFree(phone, id);

    const before = takePerson(id);
    const keepId = (before.role === "driver") === (role === "driver");
    const person = { ...before, id: keepId ? id : newPersonId(role), name: name.trim(), phone: phone.trim(), role };
    storePerson(person);
    if (leavesDriving) releaseQueuedDeliveries(id);
    changed();
    return copy(person);
  }, 400);

export const removeTeamMember = (id, { byId } = {}) =>
  simulateRequest(() => {
    const current = findPerson(id);
    checkTeamChange(current, { byId, removing: true });
    if (current.role === "driver") checkNotDelivering(current);

    const person = takePerson(id);
    if (person.role === "driver") releaseQueuedDeliveries(id);
    changed();
    return copy(person);
  }, 400);

// ── Riders ──────────────────────────────────────────────────────────────

// A rider's queue, in the order they'll handle it.
const QUEUE_ORDER = { "On the way": 0, "Ready for dispatch": 1, Pending: 2, Scheduled: 3 };
const isToday = (iso) => new Date(iso).toDateString() === new Date().toDateString();
const completedAt = (order) =>
  order.history.findLast((step) => step.status === "Completed")?.at;

const riderOrders = (riderId) => db.orders.filter((order) => order.riderId === riderId);

const withRiderStatus = (rider) => {
  const orders = riderOrders(rider.id);
  const carrying = orders.some((order) => order.status === "On the way");
  return {
    ...rider,
    status: !rider.online ? "Offline" : carrying ? "On the way" : "Available",
    deliveredToday: orders.filter(
      (order) => order.status === "Completed" && isToday(completedAt(order)),
    ).length,
  };
};

export const fetchRiders = () => simulateRequest(() => copy(db.riders.map(withRiderStatus)));

// Everything the rider app shows for one rider:
//   rider          with status and deliveredToday
//   current        the delivery to work on now (on the way, else the first
//                  one ready at the kitchen), or null
//   next           the rest of their queue, soonest first
export const fetchRiderDay = (riderId) =>
  simulateRequest(() => {
    const rider = findOrThrow(db.riders, riderId, "Rider");
    const orders = riderOrders(riderId);
    const queue = orders
      .filter((order) => order.status in QUEUE_ORDER)
      .sort(
        (a, b) =>
          QUEUE_ORDER[a.status] - QUEUE_ORDER[b.status] ||
          Date.parse(a.scheduledFor ?? a.placedAt) - Date.parse(b.scheduledFor ?? b.placedAt),
      );
    const current = ["On the way", "Ready for dispatch"].includes(queue[0]?.status)
      ? queue[0]
      : null;
    return copy({
      rider: withRiderStatus(rider),
      current,
      next: current ? queue.slice(1) : queue,
    });
  });

export const setRiderOnline = (riderId, online) =>
  simulateRequest(() => {
    const rider = findOrThrow(db.riders, riderId, "Rider");
    rider.online = online;
    changed();
    return copy(withRiderStatus(rider));
  }, 300);

const digits = (phone) => phone.replace(/\D/g, "");

// ── Live driver locations ───────────────────────────────────────────────

// Each driver's last GPS fix: { riderId, lat, lng, at }. The real driver
// app sends its position every few seconds; until then this stand-in moves
// a driver who is on the way a little towards the drop-off, keeps available
// drivers at the kitchen, and lets an offline driver's fix go stale.
const LOCATION_TICK_MS = 3000;
const STEP = 0.06; // share of the remaining distance covered per tick

const minutesAgoIso = (minutes) => new Date(Date.now() - minutes * 60000).toISOString();

const fixes = Object.fromEntries(
  Object.entries(RIDER_START).map(([riderId, start]) => [
    riderId,
    { riderId, lat: start.lat, lng: start.lng, at: minutesAgoIso(start.minutesAgo) },
  ]),
);

const moveFixes = () => {
  const now = new Date().toISOString();
  db.riders.forEach((rider) => {
    const fix = fixes[rider.id] ?? { riderId: rider.id, lat: KITCHEN.lat, lng: KITCHEN.lng, at: now };
    fixes[rider.id] = fix;
    if (!rider.online) return; // no signal: the last fix stays and ages
    const carrying = db.orders.find((o) => o.riderId === rider.id && o.status === "On the way");
    const target = carrying?.dropOff ?? KITCHEN;
    fix.lat += (target.lat - fix.lat) * STEP;
    fix.lng += (target.lng - fix.lng) * STEP;
    fix.at = now;
  });
};

const locationWatchers = new Set();
let locationTimer = null;

// Calls `onUpdate(fixes)` straight away and then whenever positions change.
// Returns a function that stops watching. Works offline too: the map keeps
// the last fixes it got.
export const watchRiderLocations = (onUpdate) => {
  locationWatchers.add(onUpdate);
  onUpdate(copy(Object.values(fixes)));
  if (!locationTimer) {
    locationTimer = setInterval(() => {
      moveFixes();
      const snapshot = Object.values(fixes);
      locationWatchers.forEach((watcher) => watcher(copy(snapshot)));
    }, LOCATION_TICK_MS);
  }
  return () => {
    locationWatchers.delete(onUpdate);
    if (locationWatchers.size === 0) {
      clearInterval(locationTimer);
      locationTimer = null;
    }
  };
};

// ── Sales analytics ─────────────────────────────────────────────────────
// Sample history for now (src/data/sales.js). The real API takes the same
// arguments and sends the same report (see lib/salesReport.js).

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
  return {
    period,
    orders: salesBetween(period.start, period.until),
    previousOrders: salesBetween(period.previousStart, period.previousUntil),
  };
};

// params: { range: "today" | "7d" | "30d" | "custom", from, to }
// from/to ("2026-11-21", both days included) for "custom" only.
export const fetchSalesReport = (params) =>
  simulateRequest(() => {
    const { period, orders, previousOrders } = salesFor(params);
    return buildSalesReport(period, orders, previousOrders);
  });

// Everything the export file needs: the report plus one row per order.
// Takes longer than the report, like a real export.
export const fetchSalesExport = (params) =>
  simulateRequest(() => {
    const { period, orders, previousOrders } = salesFor(params);
    return { report: buildSalesReport(period, orders, previousOrders), rows: exportRows(orders) };
  }, 2200);
