import { MENU } from "./menu";
import { needsPack } from "../lib/packs";
import { PACK_PRICE } from "./orders";

// Sample order history for Sales analytics: the last HISTORY_DAYS days,
// up to now. It's made from a fixed seed per date, so the numbers stay the
// same on every reload (and today's grow as the day goes on). Read it
// through fetchSalesReport in src/lib/api.js, not directly.
//
// Sale shape (the API should send the same, or we map it in api.js):
//   code          "ES-3104"
//   placedAt      ISO time
//   type          "delivery" | "pickup"
//   payment       "online" | "cash" | "pos"  (deliveries are always online)
//   items         [{ dishId, name, category, protein, qty, price }]
//                 protein is a name ("Turkey") or null; price = line total
//   packs, deliveryFee, total   whole naira

export const HISTORY_DAYS = 120;

// Orders through the day, kitchen hours 09:00–21:59 (Figma "By hour").
const HOUR_WEIGHTS = { 9: 4, 10: 7, 11: 15, 12: 34, 13: 41, 14: 26, 15: 12, 16: 10, 17: 18, 18: 33, 19: 38, 20: 24, 21: 6 };
// Sunday first, like Date.getDay(). Friday and Saturday are the busy days.
const DAY_ORDERS = [38, 31, 35, 40, 44, 58, 54];

const MAINS = [
  ["smoky-jollof", 30],
  ["asun-rice", 12],
  ["pasta-stir-fry", 8],
  ["lss-chicken", 9],
  ["shawarma", 9],
  ["asun-peppered-goat", 5],
  ["lss-fried-turkey", 4],
  ["pounded-yam", 13],
  ["efo-riro", 6],
];
const SIDES = [["spicy-moi-moi", 4], ["dodo-pepper-dip", 5], ["boiled-eggs", 2]];
const DRINKS = [["chilled-zobo", 5], ["chapman", 3], ["fresh-juices", 4]];
const PROTEIN_WEIGHTS = [["Chicken", 55], ["Turkey", 28], ["Goat meat", 17]];
const PROTEIN_PRICE = { Chicken: 0, Turkey: 500, "Goat meat": 700 };
const DELIVERY_FEES = [500, 700, 1000, 1200];

// Small seeded random numbers (mulberry32), so a date always gives the
// same orders.
const randomFor = (seed) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const pick = (random, weighted) => {
  const total = weighted.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = random() * total;
  for (const [value, weight] of weighted) {
    roll -= weight;
    if (roll < 0) return value;
  }
  return weighted[weighted.length - 1][0];
};

const dishById = Object.fromEntries(MENU.map((dish) => [dish.id, dish]));
const HOURS = Object.entries(HOUR_WEIGHTS).map(([hour, weight]) => [Number(hour), weight]);

const line = (random, dishId) => {
  const dish = dishById[dishId];
  const qty = random() < 0.15 ? 2 : 1;
  const protein = dish.proteins?.length ? pick(random, PROTEIN_WEIGHTS) : null;
  const unit = dish.price + (protein ? PROTEIN_PRICE[protein] : 0);
  return { dishId, name: dish.name, category: dish.category, protein, qty, price: unit * qty };
};

// Local midnight of a date, as "2026-11-21", the seed and the cache key.
export const dayKey = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const cache = new Map();

// Every order placed on `date` (any time that day), oldest first.
const ordersOn = (date) => {
  const key = dayKey(date);
  if (cache.has(key)) return cache.get(key);
  const [year, month, day] = key.split("-").map(Number);
  const random = randomFor(year * 10000 + month * 100 + day);
  const start = new Date(year, month - 1, day);
  const count = Math.round(DAY_ORDERS[start.getDay()] * (0.85 + random() * 0.3));

  const orders = Array.from({ length: count }, () => {
    const hour = pick(random, HOURS);
    const placed = new Date(start);
    placed.setHours(hour, Math.floor(random() * 60), Math.floor(random() * 60));

    const items = [line(random, pick(random, MAINS))];
    if (random() < 0.45) items.push(line(random, pick(random, SIDES)));
    if (random() < 0.4) items.push(line(random, pick(random, DRINKS)));

    const type = random() < 0.64 ? "delivery" : "pickup";
    const payment =
      type === "delivery" ? "online" : pick(random, [["online", 20], ["cash", 61], ["pos", 19]]);
    const subtotal = items.reduce((sum, item) => sum + item.price, 0);
    const packs =
      items.filter((item) => needsPack(item.category)).reduce((sum, item) => sum + item.qty, 0) * PACK_PRICE;
    const deliveryFee = type === "delivery" ? DELIVERY_FEES[Math.floor(random() * DELIVERY_FEES.length)] : 0;
    return { placedAt: placed.toISOString(), type, payment, items, packs, deliveryFee, total: subtotal + packs + deliveryFee };
  }).sort((a, b) => a.placedAt.localeCompare(b.placedAt));

  // Order codes count up through the history, like the real ones.
  const daysAgo = Math.round((new Date().setHours(0, 0, 0, 0) - start.getTime()) / 86400000);
  const firstCode = 3000 - daysAgo * 60;
  const withCodes = orders.map((order, index) => ({ code: `ES-${firstCode + index}`, ...order }));
  cache.set(key, withCodes);
  return withCodes;
};

// Orders placed from `from` up to (not including) `to`, never after now.
export const salesBetween = (from, to) => {
  const end = Math.min(new Date(to).getTime(), Date.now());
  const day = new Date(from);
  day.setHours(0, 0, 0, 0);
  const result = [];
  while (day.getTime() < end) {
    for (const order of ordersOn(day)) {
      const at = Date.parse(order.placedAt);
      if (at >= new Date(from).getTime() && at < end) result.push(order);
    }
    day.setDate(day.getDate() + 1);
  }
  return result;
};
