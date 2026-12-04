import { simulateRequest } from "./request";
import { MENU } from "../data/menu";
import { ORDERS } from "../data/orders";
import { CUSTOMERS, RIDERS, TEAM } from "../data/people";

// Stand-in API. Every page reads and changes data through these functions
// only, so when Olamide's API is ready we swap the insides of this file
// and the pages don't change.
//
// Each call waits a moment and fails with OfflineError when the device is
// offline, like a real request. Changes live in memory until the page is
// reloaded. Anything that changes data tells subscribers, so every open
// page (and the sidebar count) updates; useRequest does this for you.

const db = {
  orders: structuredClone(ORDERS),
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
    findOrThrow(db.riders, riderId, "Rider");
    order.riderId = riderId;
    changed();
    return copy(order);
  }, 400);

// Synchronous, for the sidebar's red count.
export const countPendingOrders = () =>
  db.orders.filter((order) => order.status === "Pending").length;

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

// ── People ──────────────────────────────────────────────────────────────

export const fetchCustomers = () => simulateRequest(() => copy(db.customers));

export const fetchCustomer = (id) =>
  simulateRequest(() => {
    const customer = findOrThrow(db.customers, id, "Customer");
    const orders = db.orders.filter((order) => order.customerId === id);
    return copy({ ...customer, recentOrders: orders });
  });

export const fetchTeam = () => simulateRequest(() => copy(db.team));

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

// Stand-in for the rider log in: any password works for a sample rider's
// phone number. The real check happens in the API.
export class WrongLoginError extends Error {
  constructor() {
    super("Phone number or password is wrong");
    this.name = "WrongLoginError";
  }
}

const digits = (phone) => phone.replace(/\D/g, "");

export const riderLogIn = (phone) =>
  simulateRequest(() => {
    const rider = db.riders.find((entry) => digits(entry.phone) === digits(phone));
    if (!rider) throw new WrongLoginError();
    return { id: rider.id, name: rider.name, phone: rider.phone, role: "rider" };
  }, 500);
