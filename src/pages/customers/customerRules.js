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

// Days are Lagos days, whatever time zone the device is set to. Lagos is
// UTC+1 all year (no summer time).
const TIME_ZONE = "Africa/Lagos";
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const lagosParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// The Lagos calendar date of a moment (ISO time or Date.now()): "2026-12-03".
// A date that's already "2026-12-03" comes back as it is.
export const lagosDate = (value) => {
  if (typeof value === "string" && DATE_ONLY.test(value)) return value;
  const parts = Object.fromEntries(
    lagosParts.formatToParts(new Date(value)).map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
};

// "2026-12-03" is a day in Lagos, not UTC midnight; ISO times are moments.
// Day-only values become noon UTC, which is the same date in Lagos.
const toDate = (value) => {
  if (DATE_ONLY.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day, 12));
  }
  return new Date(value);
};

const dayNumber = (value) => {
  const [year, month, day] = lagosDate(value).split("-").map(Number);
  return Date.UTC(year, month - 1, day) / DAY;
};

// Whole Lagos days between that day and today: 0 today, 1 yesterday.
export const daysSince = (value, now = Date.now()) => dayNumber(now) - dayNumber(value);

const dayMonth = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  day: "numeric",
  month: "short",
});
const monthYear = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  month: "short",
  year: "numeric",
});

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

// "+234 800…" → "0800…". Only a guess: "234567" may be the middle of
// "0803 123 4567", so callers try both.
const localDigits = (digits) =>
  digits.startsWith("234") && digits.length > 4 ? `0${digits.slice(3)}` : digits;

// The gap in a masked number: "•••", "…", "***" or "...".
const MASK_GAP = /[•●∙⋯…*]+|\.{2,}/;

// The number as the table shows it ("0800 ••• 0101", or "08000101" when the
// dots get lost in a copy): the digits before the gap start the number and
// the ones after end it.
const matchesMasked = (phone, before, after) => {
  if (before.length + after.length < 3 || phone.length < before.length + after.length) return false;
  return phone.startsWith(before) && phone.endsWith(after);
};

// Matches the name, or digits anywhere in the number, so staff can search
// by the last 4 digits a customer reads out ("0101"). "+234 800…", "0800…"
// and the masked "0800 ••• 0101" all work.
const matches = (customer, query) => {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  if (customer.name.toLowerCase().includes(needle)) return true;
  const phone = digitsOf(customer.phone);
  const gap = needle.match(MASK_GAP);
  if (gap) {
    const before = localDigits(digitsOf(needle.slice(0, gap.index)));
    const after = digitsOf(needle.slice(gap.index + gap[0].length));
    return matchesMasked(phone, before, after);
  }
  const digits = digitsOf(needle);
  if (digits.length < 3) return false;
  if (phone.includes(digits) || phone.includes(localDigits(digits))) return true;
  return digits.length === 8 && matchesMasked(phone, digits.slice(0, 4), digits.slice(4));
};

// Newest last order first, then by name.
export const filterCustomers = (customers, { segment = "all", query = "" }, now = Date.now()) =>
  customers
    .filter((customer) => inSegment(customer, segment, now) && matches(customer, query))
    .sort(
      (a, b) =>
        daysSince(a.lastOrder, now) - daysSince(b.lastOrder, now) || a.name.localeCompare(b.name),
    );

// "0800 000 0101" → "0800 ••• 0101". Staff see only this on screen (see
// customersApi for the WhatsApp link).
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

// The GSM-7 alphabet plain SMS use, and the characters that take two of
// its slots (an escape and the character).
const GSM_BASIC =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?" +
  "¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM_DOUBLE = "^{}[]~|\\€";

// How many texts one SMS takes. GSM-7 letters fit 160 per text (153 when
// split), with ^{}[]~|\€ counting as 2. Anything else (emoji, ₦, curly
// quotes) switches the whole SMS to 70 (67), counted in UTF-16 units, so
// an emoji is 2.
export const smsInfo = (text = "") => {
  const chars = [...text];
  const unicode = chars.some((char) => !GSM_BASIC.includes(char) && !GSM_DOUBLE.includes(char));
  const single = unicode ? 70 : 160;
  const multi = unicode ? 67 : 153;
  const length = unicode
    ? text.length
    : chars.reduce((total, char) => total + (GSM_DOUBLE.includes(char) ? 2 : 1), 0);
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
