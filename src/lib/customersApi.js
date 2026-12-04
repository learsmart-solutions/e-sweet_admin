import { simulateRequest } from "./request";
import { fetchCustomer, fetchCustomers, fetchOrders } from "./api";
import { CUSTOMER_PROFILES } from "../data/customerProfiles";
import { AUTOMATIONS } from "../data/automations";

// Stand-in API for the Customers page, kept out of api.js so it doesn't
// collide with the other open pull requests that change that file. Like
// api.js, calls wait a moment and throw OfflineError when offline.
//
// What the real API (Olamide) should do differently:
// - GET /customers?segment=&q= filters on the server, and sends phone
//   numbers already masked ("0800 ••• 0101"). Staff never need the full
//   number: "Message on WhatsApp" uses a link like
//   /customers/:id/whatsapp that redirects to wa.me, so the number isn't
//   in the page. Here the stand-in hands out the wa.me link directly.
// - GET /customers/:id returns the profile below with the order history.
// - Automations: GET /automations, PATCH /automations/:id. The server
//   checks the same things as validateAutomation (customerRules.js) and
//   only sends between 10:00 and 18:00.

const today = () => {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

// Today's live orders count as their latest order.
const withLiveOrders = (customer, orders) => {
  const live = orders.filter((order) => order.customerId === customer.id);
  return live.length ? { ...customer, lastOrder: today() } : customer;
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
    .filter((order) => order.status !== "Cancelled")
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
    const message = changes.message.trim();
    if (!message) throw new AutomationError("message", "Write the message customers will get.");
    if (message.length > 500) throw new AutomationError("message", "Keep it under 500 characters.");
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
