import { simulateRequest } from "./request";
import { fetchCustomer, fetchCustomers, fetchSampleOrders as fetchOrders } from "./api";
import { CUSTOMER_PROFILES } from "../data/customerProfiles";
import { AUTOMATIONS } from "../data/automations";
import { lagosDate, validateAutomation } from "../pages/customers/customerRules";

// Stand-in API for the Customers page, kept out of api.js so it doesn't
// collide with the other open pull requests that change that file. Like
// api.js, calls wait a moment and throw OfflineError when offline.
//
// What the real API (Olamide) should do differently:
// - GET /customers?segment=&q= filters on the server, and sends phone
//   numbers already masked ("0800 ••• 0101"). Staff never need the full
//   number: "Message on WhatsApp" uses a link like
//   /customers/:id/whatsapp that redirects to wa.me, so the number isn't
//   sent to the browser. Here the stand-in hands out the wa.me link
//   directly, so the full number is in the link (and the status bar).
//   TODO(backend): replace whatsappUrl with that redirect.
// - GET /customers/:id returns the profile below with the order history.
// - Automations: GET /automations, PATCH /automations/:id. The server
//   checks the same things as validateAutomation (customerRules.js) and
//   only sends between 10:00 and 18:00.

// Orders on the board that were really placed: not cancelled, and not
// scheduled for later. The last order and the drawer's history both use it.
const isPlaced = (order) => order.status !== "Cancelled" && order.status !== "Scheduled";

// Live orders move the last order up to the Lagos day the newest one was
// placed, so an order still on the board after midnight is "Yesterday".
const withLiveOrders = (customer, orders) => {
  const newest = orders
    .filter((order) => order.customerId === customer.id && isPlaced(order))
    .map((order) => lagosDate(order.placedAt))
    .sort()
    .at(-1);
  return newest && !(customer.lastOrder >= newest) ? { ...customer, lastOrder: newest } : customer;
};

const listFields = ({ id, name, phone, joined, orders, spent, lastOrder }) => ({
  id,
  name,
  phone,
  joined,
  orders,
  spent,
  lastOrder,
});

// [{ id, name, phone, joined, orders, spent, lastOrder, favourite }]
// `favourite` is for the automated-message preview ({favourite dish}).
export const fetchCustomerList = async () => {
  const [customers, orders] = await Promise.all([fetchCustomers(), fetchOrders()]);
  return customers.map((customer) => ({
    ...listFields(withLiveOrders(customer, orders)),
    favourite: CUSTOMER_PROFILES[customer.id]?.favourite ?? null,
  }));
};

const itemsSummary = (items) =>
  items.map((item) => (item.qty > 1 ? `${item.name} ×${item.qty}` : item.name)).join(", ");

// The list fields plus favourite, referred, note, whatsappUrl and history
// ([{ code, date, summary, total }], newest first; today's orders on top).
export const fetchCustomerDetail = async (id) => {
  const customer = await fetchCustomer(id);
  const profile = CUSTOMER_PROFILES[id] ?? { favourite: null, referred: 0, note: "", history: [] };
  const live = [...customer.recentOrders]
    .filter(isPlaced)
    .sort((a, b) => b.placedAt.localeCompare(a.placedAt))
    .map((order) => ({
      code: order.code,
      date: order.placedAt,
      summary: itemsSummary(order.items),
      total: order.total,
    }));
  const digits = customer.phone.replace(/\D/g, "").replace(/^0/, "");
  return {
    ...listFields(withLiveOrders(customer, customer.recentOrders)),
    favourite: profile.favourite,
    referred: profile.referred,
    note: profile.note,
    whatsappUrl: `https://wa.me/234${digits}`,
    history: [...live, ...profile.history],
  };
};

// ── Automated messages ──────────────────────────────────────────────────

const automations = structuredClone(AUTOMATIONS);
const CHANNELS = ["whatsapp", "sms"];

export class AutomationError extends Error {
  constructor(field, message) {
    super(message);
    this.name = "AutomationError";
    this.field = field;
  }
}

const findAutomation = (id) => {
  const automation = automations.find((entry) => entry.id === id);
  if (!automation) throw new AutomationError("id", "That message no longer exists.");
  return automation;
};

export const fetchAutomations = () => simulateRequest(() => structuredClone(automations), 500);

// Turns one on or off from its card. Returns the automation.
export const setAutomationOn = (id, on) =>
  simulateRequest(() => {
    const automation = findAutomation(id);
    automation.on = on;
    return structuredClone(automation);
  }, 300);

// changes: { on, timing, channel, message }. Returns the automation.
export const saveAutomation = (id, changes) =>
  simulateRequest(() => {
    const automation = findAutomation(id);
    // The dialog's checks (empty, too long, unknown placeholders like
    // {name}). The real API must make them too.
    const problems = validateAutomation(changes);
    if (problems.message) throw new AutomationError("message", problems.message);
    const message = changes.message.trim();
    if (!automation.timings.some((option) => option.id === changes.timing)) {
      throw new AutomationError("timing", "Choose when it sends.");
    }
    if (!CHANNELS.includes(changes.channel)) {
      throw new AutomationError("channel", "Choose WhatsApp or SMS.");
    }
    Object.assign(automation, {
      on: Boolean(changes.on),
      timing: changes.timing,
      channel: changes.channel,
      message,
    });
    return structuredClone(automation);
  }, 500);
