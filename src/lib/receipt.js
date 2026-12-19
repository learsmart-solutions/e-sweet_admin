import { formatNaira, formatNairaKobo } from "./format";

// What the two receipts (Figma "Part 4 · Receipts", 619:16363 and
// 619:16819) say, from a receipt as lib/api.js fetchReceipt returns it.

// The kitchen, as the customer site shows it (e-sweet/src/lib/contact.js
// and site.js). Change them there too.
export const STORE = {
  address: "20A Idiroko Road, Sango Otta, Ogun State",
  shortAddress: "20A Idiroko Road, Sango Otta",
  phone: "0706 277 9851",
  whatsappHours: "09:00–21:00",
  // The customer site. The QR on the receipt opens the order there.
  site: "https://e-sweet.learnsmartng.workers.dev",
};

export const siteHost = new URL(STORE.site).host;

// Web orders open on the customer's order page (they're signed in there);
// walk-ins have no account, so theirs opens the menu to order online.
export const qrLink = (receipt) =>
  receipt.walkIn ? `${STORE.site}/` : `${STORE.site}/settings/orders/${encodeURIComponent(receipt.id)}`;

// "Fri 21 Nov 2026, 12:01", in the kitchen's time whatever the device says.
const dateParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Lagos",
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
export const formatReceiptDate = (isoTime) => {
  const part = Object.fromEntries(
    dateParts.formatToParts(new Date(isoTime)).map(({ type, value }) => [type, value]),
  );
  return `${part.weekday} ${part.day} ${part.month} ${part.year}, ${part.hour}:${part.minute}`;
};

// "Ada Okafor" → "Ada O."; one name stays as it is.
export const shortName = (name = "") => {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last.charAt(0).toUpperCase()}.` : first ?? "";
};

// "+2348031234567" or "08031234567" → "0803 ••• 4567". A paper receipt can
// be left on a counter, so the full number never goes on it.
export const maskPhone = (phone = "") => {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("234")) digits = `0${digits.slice(3)}`;
  if (digits.length < 8) return "";
  return `${digits.slice(0, 4)} ••• ${digits.slice(-4)}`;
};

// The thermal receipt's customer line: "Ada O. · 0803 ••• 4567".
export const customerLine = (receipt) => {
  const name = shortName(receipt.customer.name) || (receipt.walkIn ? "Walk-in" : "Customer");
  const phone = maskPhone(receipt.customer.phone);
  return phone ? `${name} · ${phone}` : name;
};

const ONLINE_CHANNELS = {
  card: "card",
  bank_transfer: "bank transfer",
  bank: "bank",
  ussd: "USSD",
  mobile_money: "mobile money",
  qr: "QR",
};
const COUNTER_CHANNELS = { cash: "Cash", card: "POS card", bank_transfer: "Bank transfer" };

const cardDigits = (payment) => (payment.cardLast4 ? ` •••• ${payment.cardLast4}` : "");

// Thermal "Payment" row: "Paid online · card •••• 4821", "Cash", "POS card".
export const paymentLine = (receipt) => {
  const { payment } = receipt;
  if (!payment) return receipt.walkIn ? "Paid at the counter" : "Paid online";
  if (payment.online) {
    const channel = ONLINE_CHANNELS[payment.channel];
    if (!channel) return "Paid online";
    return `Paid online · ${channel}${payment.channel === "card" ? cardDigits(payment) : ""}`;
  }
  return COUNTER_CHANNELS[payment.channel] ?? "Paid at the counter";
};

// Digital "Payment" row: "Card •••• 4821 · ref PSK-7Q2K9XA", "Cash at the counter".
export const paymentSummary = (receipt) => {
  const { payment } = receipt;
  if (!payment || !payment.online) {
    const channel = COUNTER_CHANNELS[payment?.channel];
    return channel ? `${channel} at the counter` : "Paid at the counter";
  }
  const channel = ONLINE_CHANNELS[payment.channel];
  const how = channel
    ? `${channel.charAt(0).toUpperCase()}${channel.slice(1)}${payment.channel === "card" ? cardDigits(payment) : ""}`
    : "Online";
  return payment.reference ? `${how} · ref ${payment.reference}` : how;
};

// "DELIVERY · PAID", "PICKUP · CANCELLED".
export const statusLine = (receipt) =>
  `${receipt.type === "delivery" ? "DELIVERY" : "PICKUP"} · ${receipt.cancelled ? "CANCELLED" : "PAID"}`;

// The money rows both receipts share, in order. Rows that don't apply
// (no packs, no delivery fee, no discount, no service fee) are left out. Delivery is free
// for now (Store settings → Delivery fee ₦0), so its row only shows if a
// fee is charged again.
export const moneyRows = (receipt, { long = false } = {}) =>
  [
    { label: "Subtotal", amount: receipt.subtotal },
    receipt.packCount > 0 && {
      label: `${long ? "Take-away packs" : "Packs"} (${receipt.packCount} × ${formatNaira(receipt.packPrice)})`,
      amount: receipt.packs,
    },
    receipt.type === "delivery" &&
      receipt.deliveryFee > 0 && { label: "Delivery fee", amount: receipt.deliveryFee },
    receipt.discount > 0 && { label: "Discount", amount: receipt.discount, minus: true },
    serviceFee(receipt) && { label: "Service fee", amount: serviceFee(receipt) },
  ].filter(Boolean);

// "Service fee": Paystack's fee on an online payment, or null. The
// customer pays it (Paystack's "customer pays fees" setting), so their card
// was charged the order total plus this.
export const serviceFee = (receipt) => {
  const fees = receipt.payment?.online ? receipt.payment.fees : null;
  return fees > 0 ? fees : null;
};

// What the customer paid: the order total, plus the service fee on an
// online payment. It can carry kobo, so show it with formatNairaKobo.
export const totalPaid = (receipt) => receipt.total + (serviceFee(receipt) ?? 0);

// A money row's amount: "₦600", "₦212.50", or "−₦500" for a discount.
// `format` is formatNairaKobo, or formatAmountKobo for the thermal
// receipt's plain figures.
export const rowAmount = (row, format = formatNairaKobo) => `${row.minus ? "−" : ""}${format(row.amount)}`;

// The receipt as a WhatsApp message, for "Send on WhatsApp".
export const receiptText = (receipt) =>
  [
    `*e'sweet receipt ${receipt.code}*`,
    formatReceiptDate(receipt.date),
    "",
    ...receipt.items.map((item) => `${item.qty}× ${item.name} — ${formatNaira(item.lineTotal)}`),
    "",
    ...moneyRows(receipt, { long: true }).map((row) => `${row.label}: ${rowAmount(row)}`),
    `*${receipt.cancelled ? "Total" : "Total paid"}: ${formatNairaKobo(totalPaid(receipt))}*`,
    paymentSummary(receipt),
    "",
    "Your belle go thank you!",
    `Questions? WhatsApp us ${STORE.whatsappHours} on ${STORE.phone}.`,
  ].join("\n");
