// Sample automated messages for the Customers page (Figma "Automated
// engagement", 459:14945). Read them through src/lib/customersApi.js.
//
//   id, name, icon        "star" | "user" | "clock" | "gift"
//   audience              who gets it: "everyone" | "new" | "lapsed" | "referrers"
//   timing                the chosen option's id; timings lists the choices
//   note                  small print under "When it sends", or ""
//   channel               "whatsapp" | "sms"
//   on                    sending or not
//   message               with {first name}, {favourite dish}, {last order date}
//   sent                  { count, period }: "Sent 312 this week"

export const AUTOMATIONS = [
  {
    id: "thank-you",
    name: "Thank you",
    icon: "star",
    audience: "everyone",
    timing: "after-delivery",
    timings: [
      { id: "after-delivery", label: "Right after every delivered order" },
      { id: "hour-after-delivery", label: "An hour after every delivered order" },
    ],
    note: "",
    channel: "whatsapp",
    on: true,
    message: "Thanks for ordering from e'sweet, {first name}! Enjoy your food, and tell us how it was 🙏",
    sent: { count: 312, period: "this week" },
  },
  {
    id: "welcome",
    name: "Welcome",
    icon: "user",
    audience: "new",
    timing: "first-order",
    timings: [
      { id: "first-order", label: "After a first order" },
      { id: "day-after-first-order", label: "A day after a first order" },
    ],
    note: "",
    channel: "whatsapp",
    on: true,
    message: "Welcome to e'sweet, {first name}! Save our number so you never miss a jollof drop 🔥",
    sent: { count: 86, period: "this month" },
  },
  {
    id: "we-miss-you",
    name: "We miss you",
    icon: "clock",
    audience: "lapsed",
    timing: "14-days",
    timings: [
      { id: "7-days", label: "7 days after their last order" },
      { id: "14-days", label: "14 days after their last order" },
      { id: "30-days", label: "30 days after their last order" },
    ],
    note: "Sends once, between 10:00 and 18:00.",
    channel: "whatsapp",
    on: false,
    message:
      "Hi {first name}, we miss you at e'sweet! Here’s ₦500 off your next order with code COMEBACK. The jollof is still smoky 🔥",
    sent: { count: 0, period: "this month" },
  },
  {
    id: "referral-reward",
    name: "Referral reward",
    icon: "gift",
    audience: "referrers",
    timing: "friend-delivered",
    timings: [{ id: "friend-delivered", label: "When a friend’s first order is delivered" }],
    note: "",
    channel: "whatsapp",
    on: true,
    message: "{first name}, your friend just had their first e'sweet order! Your ₦500 reward is in your account 🎁",
    sent: { count: 23, period: "this month" },
  },
];
