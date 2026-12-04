// Plain rules for the Customers page, kept apart from the screens so
// they're easy to read and test. `now` is passed in (Date.now()) so tests
// can pin the day.

const DAY = 24 * 60 * 60 * 1000;

// Who counts as what. The chips, the name tags and the "We miss you"
// audience all use these.
export const REGULAR_ORDERS = 5; // 5 or more orders
export const NEW_DAYS = 30; // joined in the last 30 days
export const LAPSED_DAYS = 14; // no order for 14 days or more

// ── Dates ───────────────────────────────────────────────────────────────

// "2026-12-03" is a day in Lagos, not UTC midnight; ISO times are moments.
const toDate = (value) => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
  }
  return new Date(value);
};

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

// Whole days between that day and today: 0 today, 1 yesterday.
export const daysSince = (value, now = Date.now()) =>
  Math.round((startOfDay(new Date(now)) - startOfDay(toDate(value))) / DAY);

const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const monthYear = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric" });

// The table's "Last order": Today, Yesterday, 5 days ago … 28 Oct.
export const lastOrderText = (value, now = Date.now()) => {
  const days = daysSince(value, now);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 60) return `${days} days ago`;
  return dayMonth.format(toDate(value));
};

// Order history: Today, Yesterday, 18 Nov.
export const historyDateText = (value, now = Date.now()) => {
  const days = daysSince(value, now);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return dayMonth.format(toDate(value));
};

// ── Who's who ───────────────────────────────────────────────────────────

export const isRegular = (customer) => customer.orders >= REGULAR_ORDERS;
export const isNew = (customer, now = Date.now()) => daysSince(customer.joined, now) < NEW_DAYS;
export const isLapsed = (customer, now = Date.now()) =>
  daysSince(customer.lastOrder, now) >= LAPSED_DAYS;

// The tag after the name in the table: "Ada Okafor · Regular".
export const tagFor = (customer, now = Date.now()) => {
  if (isRegular(customer)) return "Regular";
  if (isNew(customer, now)) return "New";
  return null;
};

// Under the name in the customer panel.
export const sinceText = (customer, now = Date.now()) => {
  const joined = toDate(customer.joined);
  if (isRegular(customer)) return `Regular since ${monthYear.format(joined)}`;
  if (isNew(customer, now)) return `New · joined ${dayMonth.format(joined)}`;
  return `Customer since ${monthYear.format(joined)}`;
};

export const SEGMENTS = [
  { id: "all", label: "All" },
  { id: "regular", label: "Regulars" },
  { id: "new", label: "New" },
  { id: "lapsed", label: "Haven’t ordered lately" },
];

const inSegment = (customer, segment, now) => {
  if (segment === "regular") return isRegular(customer);
  if (segment === "new") return isNew(customer, now);
  if (segment === "lapsed") return isLapsed(customer, now);
  return true;
};

export const segmentCounts = (customers, now = Date.now()) =>
  Object.fromEntries(
    SEGMENTS.map((segment) => [
      segment.id,
      customers.filter((customer) => inSegment(customer, segment.id, now)).length,
    ]),
  );

// "9 customers · 2 new in the last 30 days"
export const summaryText = (customers, now = Date.now()) => {
  const fresh = customers.filter((customer) => isNew(customer, now)).length;
  const total = `${customers.length} ${customers.length === 1 ? "customer" : "customers"}`;
  return fresh ? `${total} · ${fresh} new in the last ${NEW_DAYS} days` : total;
};

// ── Search and list ─────────────────────────────────────────────────────

const digitsOf = (text = "") => text.replace(/\D/g, "");

// Matches the name, or digits anywhere in the number, so staff can search
// by the last 4 digits a customer reads out ("0101"). "+234 800…" and
// "0800…" both work.
const matches = (customer, query) => {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  if (customer.name.toLowerCase().includes(needle)) return true;
  let digits = digitsOf(needle);
  if (digits.startsWith("234") && digits.length > 4) digits = `0${digits.slice(3)}`;
  return digits.length >= 3 && digitsOf(customer.phone).includes(digits);
};

// Newest last order first, then by name.
export const filterCustomers = (customers, { segment = "all", query = "" }, now = Date.now()) =>
  customers
    .filter((customer) => inSegment(customer, segment, now) && matches(customer, query))
    .sort(
      (a, b) =>
        daysSince(a.lastOrder, now) - daysSince(b.lastOrder, now) || a.name.localeCompare(b.name),
    );

// "0800 000 0101" → "0800 ••• 0101". Staff see only this; WhatsApp opens
// through customersApi without showing the full number.
export const maskPhone = (phone = "") => {
  const digits = digitsOf(phone);
  if (digits.length < 8) return "•••";
  return `${digits.slice(0, 4)} ••• ${digits.slice(-4)}`;
};

// "Ada Okafor" → "A"
export const initialOf = (name = "") => name.trim().charAt(0).toUpperCase();

// ── Automated messages ──────────────────────────────────────────────────

export const TOKENS = ["{first name}", "{favourite dish}", "{last order date}"];
export const MAX_MESSAGE = 500;

// Placeholders the message uses that we can't fill: ["{name}"].
export const unknownTokens = (message = "") =>
  [...new Set(message.match(/\{[^{}]*\}/g) ?? [])].filter((token) => !TOKENS.includes(token));

// The message as `customer` would get it.
export const fillMessage = (message, customer, now = Date.now()) =>
  message
    .replaceAll("{first name}", customer?.name.split(" ")[0] ?? "there")
    .replaceAll("{favourite dish}", customer?.favourite?.dish ?? "our jollof")
    .replaceAll(
      "{last order date}",
      customer?.lastOrder ? historyDateText(customer.lastOrder, now) : "your last visit",
    );

// How many texts one SMS takes. Plain letters fit 160 per text (153 when
// split); emoji, ₦ and curly quotes switch the whole SMS to 70 (67).
export const smsInfo = (text = "") => {
  const unicode = /[^\n\r\x20-\x7E]/.test(text);
  const single = unicode ? 70 : 160;
  const multi = unicode ? 67 : 153;
  const length = [...text].length;
  const parts = length <= single ? 1 : Math.ceil(length / multi);
  return { length, parts, unicode, limit: parts === 1 ? single : multi * parts };
};

// { message } when something is wrong; empty when it can be saved.
export const validateAutomation = (form) => {
  const message = form.message.trim();
  if (!message) return { message: "Write the message customers will get." };
  if (message.length > MAX_MESSAGE) {
    return { message: `Keep it under ${MAX_MESSAGE} characters.` };
  }
  const unknown = unknownTokens(message);
  if (unknown.length) {
    return {
      message: `${unknown.join(", ")} can't be filled in. Use ${TOKENS.join(", ")}.`,
    };
  }
  return {};
};

export const timingLabel = (automation, timing = automation.timing) =>
  automation.timings.find((option) => option.id === timing)?.label ?? "";

// The card's green line: "Sent 312 this week", or "Off".
export const sentText = (automation) => {
  if (!automation.on) return "Off";
  if (!automation.sent?.count) return "On · nothing sent yet";
  return `Sent ${automation.sent.count} ${automation.sent.period}`;
};

// Customers whose last order was at least `days` ago ("14-days" → 14).
export const lapsedCount = (customers, timing, now = Date.now()) => {
  const days = Number.parseInt(timing, 10) || LAPSED_DAYS;
  return customers.filter((customer) => daysSince(customer.lastOrder, now) >= days).length;
};

// Under the preview: who it goes to. `count` is for "lapsed" only.
export const audienceText = (audience, count = 0) => {
  if (audience === "lapsed") {
    return `To ${count} ${count === 1 ? "customer" : "customers"} who haven’t ordered lately`;
  }
  if (audience === "new") return "To each new customer";
  if (audience === "referrers") return "To the customer whose friend ordered";
  return "To every customer";
};
