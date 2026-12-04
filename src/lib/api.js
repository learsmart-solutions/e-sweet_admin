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
    findOrThrow(db.riders, riderId, "Driver");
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

export const fetchRiders = () => simulateRequest(() => copy(db.riders));
