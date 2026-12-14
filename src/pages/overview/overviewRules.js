import { inKitchen } from "../../lib/kitchen";

// Plain rules for the Overview (Part 11), kept apart from the screen so
// they're easy to read and test. No Figma frame yet: the page reuses the
// Summary tile, Status pill and Empty state from the kit.

// What customers are told on the e'sweet site. Keep these in step with the
// customer app (e-sweet) when they change.
export const KITCHEN_FACTS = [
  { value: "20 ft", label: "Container kitchen in Ota, Ogun State" },
  { value: "25 min", label: "Average take-out pickup" },
  { value: "10+", label: "Dishes on the menu" },
  { value: "4.8★", label: "From 50+ happy eaters" },
];

// How many rows "Needs you now" shows before "See all".
export const ATTENTION_LIMIT = 6;

export const isToday = (isoTime, now = Date.now()) =>
  new Date(isoTime).toDateString() === new Date(now).toDateString();

const notSent = (order) => order.status === "Pending" && !order.sentToKitchenAt;
const isReady = (order) =>
  order.status === "Ready for dispatch" || order.status === "Ready for pickup";

// The numbers across the top. Cancelled orders don't count as orders or sales.
export const todaySummary = (orders, now = Date.now()) => {
  const today = orders.filter((order) => order.status !== "Cancelled" && isToday(order.placedAt, now));
  // Board orders have no prices (only walk-ins placed on this device do);
  // admins get the day's real totals from the daily report instead.
  const sales = today.reduce((sum, order) => sum + (order.total ?? 0), 0);
  return {
    orders: today.length,
    delivery: today.filter((order) => order.type === "delivery").length,
    pickup: today.filter((order) => order.type === "pickup").length,
    sales,
    average: today.length ? Math.round(sales / today.length) : 0,
    toSend: orders.filter(notSent).length,
    inKitchen: orders.filter(inKitchen).length,
    ready: orders.filter(isReady).length,
    onTheWay: orders.filter((order) => order.status === "On the way").length,
  };
};

// Orders waiting on the attendant, oldest first. `since` is when the wait
// started; `to` is the page where it's handled.
export const needsAttention = (orders) =>
  orders
    .flatMap((order) => {
      if (notSent(order)) {
        return [{ order, task: "Send to kitchen", since: order.placedAt, to: "/orders" }];
      }
      const readyAt = order.history.findLast((step) => step.status === order.status)?.at ?? order.placedAt;
      // The API gives a delivery to whichever driver picks it up.
      if (order.status === "Ready for dispatch" && !order.riderId) {
        return [{ order, task: "Waiting for a driver", since: readyAt, to: "/orders" }];
      }
      if (order.status === "Ready for pickup") {
        return [{ order, task: "Waiting at the window", since: readyAt, to: "/counter/queue" }];
      }
      return [];
    })
    .sort((a, b) => Date.parse(a.since) - Date.parse(b.since));

// Dishes on sale (not hidden), and what has run out: whole dishes and the
// proteins or extras sold out across the menu (one entry per choice).
export const menuSummary = (menu) => {
  const listed = menu.filter((dish) => dish.stock !== "hidden");
  const soldOutDishes = listed.filter((dish) => dish.stock === "sold-out").map((dish) => dish.name);
  const options = new Map();
  listed.forEach((dish) =>
    [...(dish.proteins ?? []), ...(dish.extras ?? [])].forEach((option) => {
      if (option.stock === "sold-out") options.set(option.id, option.name);
    }),
  );
  return {
    onSale: listed.length - soldOutDishes.length,
    listed: listed.length,
    soldOutDishes,
    soldOutOptions: [...options.values()],
  };
};

// Drivers by status ("Available", "On the way", "Offline"); invited drivers
// who haven't joined yet aren't counted.
export const driverSummary = (riders) => {
  const joined = riders.filter((rider) => !rider.invited);
  const count = (status) => joined.filter((rider) => rider.status === status).length;
  return {
    available: count("Available"),
    onTheWay: count("On the way"),
    offline: count("Offline"),
    deliveredToday: joined.reduce((sum, rider) => sum + rider.deliveredToday, 0),
  };
};
