import { CATEGORIES, MENU } from "../data/menu";
import { CUSTOM_PLATE_ID } from "./customPlate";

// Works out the Sales analytics numbers from a list of orders (see
// src/data/sales.js for the order shape). Kept apart from api.js so the
// real API can do this on the server and send the same report shape.

const DAY_MS = 86400000;
export const KITCHEN_HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];
// Figma "By hour": the lunch and dinner rushes are red.
export const RUSH_HOURS = [12, 13, 18, 19];

export const PAYMENT_LABELS = { online: "Online", cash: "Cash", transfer: "Transfer", pos: "POS" };
const TYPE_LABELS = { delivery: "Delivery", pickup: "Pickup" };

const startOfDay = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};
const addDays = (date, days) => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};
// Parses "2026-11-21" as a local date (new Date("2026-11-21") is UTC).
export const parseDay = (key) => {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
};

// The period a range covers, and the one it's compared with: the same
// length just before it. When the period ends after now (today is still
// going), the comparison stops at the same point, so a half day isn't
// compared with a whole one.
//   range  "today" | "7d" | "30d" | "custom" (with from/to as "2026-11-21",
//          both days included)
export const periodFor = ({ range, from, to }, now = new Date()) => {
  const today = startOfDay(now);
  let start;
  let end;
  if (range === "custom") {
    start = parseDay(from);
    end = addDays(parseDay(to), 1);
  } else {
    const days = range === "30d" ? 30 : range === "7d" ? 7 : 1;
    start = addDays(today, 1 - days);
    end = addDays(today, 1);
  }
  const days = Math.round((end - start) / DAY_MS);
  const until = new Date(Math.min(end.getTime(), now.getTime()));
  const previousStart = addDays(start, -days);
  return {
    start,
    end,
    until,
    days,
    previousStart,
    previousEnd: start,
    previousUntil: new Date(previousStart.getTime() + (until - start)),
  };
};

const shortDate = (date, withYear) =>
  date.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) });

// "15–21 Nov 2026", "28 Nov – 4 Dec 2026", "Mon 7 Dec 2026"
export const formatPeriod = (start, end, { withYear = true } = {}) => {
  const last = addDays(end, -1);
  if (last.getTime() === start.getTime()) {
    return start.toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      ...(withYear ? { year: "numeric" } : {}),
    });
  }
  if (start.getMonth() === last.getMonth() && start.getFullYear() === last.getFullYear()) {
    return `${start.getDate()}–${shortDate(last, withYear)}`;
  }
  return `${shortDate(start, start.getFullYear() !== last.getFullYear() && withYear)} – ${shortDate(last, withYear)}`;
};

const percentChange = (current, previous) =>
  previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;

const totals = (orders) => {
  const revenue = orders.reduce((sum, order) => sum + order.total, 0);
  const deliveries = orders.filter((order) => order.type === "delivery").length;
  return {
    revenue,
    orders: orders.length,
    averageOrder: orders.length ? Math.round(revenue / orders.length) : 0,
    deliveryShare: orders.length ? Math.round((deliveries / orders.length) * 100) : 0,
  };
};

// Shares that add up to exactly 100 (largest remainders get the spare
// points), so the bars and the legend never read 99% or 101%.
const sharesOf = (values) => {
  const total = values.reduce((sum, value) => sum + value, 0);
  if (!total) return values.map(() => 0);
  const raw = values.map((value) => (value / total) * 100);
  const floors = raw.map(Math.floor);
  let spare = 100 - floors.reduce((sum, value) => sum + value, 0);
  raw
    .map((value, index) => ({ index, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest)
    .forEach(({ index }) => {
      if (spare > 0) {
        floors[index] += 1;
        spare -= 1;
      }
    });
  return floors;
};

// menu: { dishes, categories } from the live menu; the sample menu if left
// out. A sale's category is its dish's category on the menu now.
export const buildSalesReport = (
  period,
  orders,
  previousOrders,
  { dishes = MENU, categories: categoryNames = CATEGORIES } = {},
) => {
  const current = totals(orders);
  const previous = totals(previousOrders);

  const byDay = Array.from({ length: period.days }, (_, index) => {
    const start = addDays(period.start, index);
    const end = addDays(start, 1);
    const dayOrders = orders.filter((order) => {
      const at = Date.parse(order.placedAt);
      return at >= start.getTime() && at < end.getTime();
    });
    return {
      date: start.toISOString(),
      revenue: dayOrders.reduce((sum, order) => sum + order.total, 0),
      orders: dayOrders.length,
    };
  });

  // Average orders in each hour over the days the period has reached.
  const daysSoFar = Math.max(1, Math.ceil((period.until - period.start) / DAY_MS));
  const byHour = KITCHEN_HOURS.map((hour) => ({
    hour,
    orders: Math.round(orders.filter((order) => new Date(order.placedAt).getHours() === hour).length / daysSoFar),
  }));

  const dishById = new Map(dishes.map((dish) => [dish.id, dish]));
  const items = orders
    .flatMap((order) => order.items)
    .map((item) => ({ ...item, category: dishById.get(item.dishId)?.category ?? item.category }));
  const categoryRevenue = categoryNames.map((category) =>
    items.filter((item) => item.category === category).reduce((sum, item) => sum + item.price, 0),
  );
  const categoryShares = sharesOf(categoryRevenue);
  const categories = categoryNames.map((name, index) => ({ name, share: categoryShares[index] }));

  const methods = Object.keys(PAYMENT_LABELS);
  const paymentShares = sharesOf(
    methods.map((method) =>
      orders.filter((order) => order.payment === method).reduce((sum, order) => sum + order.total, 0),
    ),
  );
  const payments = methods.map((method, index) => ({
    method,
    label: PAYMENT_LABELS[method],
    share: paymentShares[index],
  }));

  const itemRevenue = items.reduce((sum, item) => sum + item.price, 0);
  // Custom plates are listed on their own: they aren't a dish on the menu.
  const customPlate = items.find((item) => item.dishId === CUSTOM_PLATE_ID);
  const sellable = customPlate
    ? [...dishes, { id: CUSTOM_PLATE_ID, name: customPlate.name, category: customPlate.category }]
    : dishes;
  const products = sellable.map((dish) => {
    const lines = items.filter((item) => item.dishId === dish.id);
    const units = lines.reduce((sum, item) => sum + item.qty, 0);
    const revenue = lines.reduce((sum, item) => sum + item.price, 0);
    const proteinUnits = {};
    lines.forEach((item) => {
      if (item.protein) proteinUnits[item.protein] = (proteinUnits[item.protein] ?? 0) + item.qty;
    });
    const [topName, topUnits] = Object.entries(proteinUnits).sort((a, b) => b[1] - a[1])[0] ?? [];
    return {
      id: dish.id,
      name: dish.name,
      category: dish.category,
      units,
      revenue,
      share: itemRevenue ? Math.round((revenue / itemRevenue) * 100) : 0,
      topProtein: topName ? { name: topName, share: Math.round((topUnits / units) * 100) } : null,
      hidden: dish.stock === "hidden",
    };
  })
    // Archived dishes only when they sold in the period.
    .filter((product) => !product.hidden || product.units > 0)
    .map(({ hidden: _hidden, ...product }) => product);

  return {
    period: {
      from: period.start.toISOString(),
      to: period.end.toISOString(),
      days: period.days,
      label: formatPeriod(period.start, period.end),
      compareLabel: formatPeriod(period.previousStart, period.previousEnd, { withYear: false }),
    },
    summary: {
      ...current,
      change: {
        revenue: percentChange(current.revenue, previous.revenue),
        orders: percentChange(current.orders, previous.orders),
        averageOrder: percentChange(current.averageOrder, previous.averageOrder),
        // Percentage points: 64% delivery last week, 59% now → -5.
        deliveryShare: previous.orders ? current.deliveryShare - previous.deliveryShare : null,
      },
    },
    byDay,
    byHour,
    categories,
    payments,
    products,
  };
};

// ── From the server's daily reports ─────────────────────────────────────
//
// The API's daily report (fetchDailyReport) counts every paid order, not
// only the ones a device saw, but one whole Lagos day at a time. These are
// the parts of the report it can give: the totals and their change, each
// day's revenue and orders, and the payment methods.

// "2026-12-21" for each day of the period, from its first.
export const periodDayKeys = (start, days) =>
  Array.from({ length: days }, (_, index) => dayOf(addDays(start, index)));

const MANUAL_METHOD = { cash: "cash", bank_transfer: "transfer", card: "pos" };
// A daily report's payment line → "online" | "cash" | "transfer" | "pos".
const methodOf = (line) =>
  line.provider === "manual" ? (MANUAL_METHOD[line.channel] ?? "cash") : "online";

const dayTotals = (reports) => {
  const revenue = reports.reduce((sum, day) => sum + day.revenue, 0);
  const orders = reports.reduce((sum, day) => sum + day.orders, 0);
  const deliveries = reports.reduce(
    (sum, day) =>
      sum + (day.byFulfilment.find((line) => line.fulfilmentType === "delivery")?.count ?? 0),
    0,
  );
  return {
    revenue,
    orders,
    averageOrder: orders ? Math.round(revenue / orders) : 0,
    deliveryShare: orders ? Math.round((deliveries / orders) * 100) : 0,
  };
};

// days and previousDays: the period's daily reports in order, and the
// previous period's. today: today's key ("2026-12-21"). Today isn't over,
// and a daily report is a whole day, so the change compares only the days
// that are over: the first `changeDays` of each period. 0 (the Today range)
// means no change yet.
export const serverSales = (days, previousDays, today) => {
  const changeDays = days.filter((day) => day.date < today).length;
  const current = dayTotals(days);
  const done = dayTotals(days.slice(0, changeDays));
  const before = dayTotals(previousDays.slice(0, changeDays));
  const compared = changeDays > 0;

  const methods = Object.keys(PAYMENT_LABELS);
  const byMethod = Object.fromEntries(methods.map((method) => [method, 0]));
  days.forEach((day) =>
    day.byPaymentChannel.forEach((line) => {
      byMethod[methodOf(line)] += line.revenue;
    }),
  );
  const shares = sharesOf(methods.map((method) => byMethod[method]));

  return {
    summary: {
      ...current,
      change: {
        revenue: compared ? percentChange(done.revenue, before.revenue) : null,
        orders: compared ? percentChange(done.orders, before.orders) : null,
        averageOrder: compared ? percentChange(done.averageOrder, before.averageOrder) : null,
        deliveryShare: compared && before.orders ? done.deliveryShare - before.deliveryShare : null,
      },
    },
    byDay: days.map((day) => ({
      date: parseDay(day.date).toISOString(),
      revenue: day.revenue,
      orders: day.orders,
    })),
    payments: methods.map((method, index) => ({ method, label: PAYMENT_LABELS[method], share: shares[index] })),
    changeDays,
  };
};

const time =(iso) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const date = (iso) => dayOf(new Date(iso));
const dayOf = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// One row per order, for the export.
export const exportRows = (orders) =>
  orders.map((order) => ({
    code: `#${order.code}`,
    date: date(order.placedAt),
    time: time(order.placedAt),
    items: order.items
      .map((item) => `${item.qty}× ${item.name}${item.protein ? ` (${item.protein})` : ""}`)
      .join(", "),
    type: TYPE_LABELS[order.type],
    payment: PAYMENT_LABELS[order.payment],
    total: order.total,
  }));
