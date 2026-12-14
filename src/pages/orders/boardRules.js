import { formatClock } from "../../lib/format";
import { inKitchen } from "../../lib/kitchen";

// Board rules for Live orders: which column an order sits in, which button
// moves it on, and the filter chips. Statuses are the StatusPill labels
// from src/data/orders.js.
//
//   Scheduled / Pending  → staff "Send to kitchen" (still Pending, waiting
//   for the chef)  → chef marks it Ready for dispatch / Ready for pickup
//   → delivery: staff assign a rider; the rider taps "Picked up" (On the
//     way) and "Mark as delivered" (Completed) in the rider app
//   → pickup: staff "Mark collected" (Completed) at the counter

export const COLUMNS = [
  {
    id: "pending",
    title: "Pending",
    dot: "bg-sun",
    statuses: ["Scheduled", "Pending"],
  },
  {
    id: "ready",
    title: "Ready for dispatch",
    dot: "bg-sky",
    statuses: ["Ready for dispatch", "Ready for pickup", "On the way"],
  },
  {
    id: "completed",
    title: "Completed",
    dot: "bg-leaf",
    statuses: ["Completed"],
  },
];

export const FILTERS = [
  { id: "all", label: "All", test: () => true },
  { id: "delivery", label: "Delivery", test: (order) => order.type === "delivery" },
  { id: "pickup", label: "Pickup", test: (order) => order.type === "pickup" },
  { id: "scheduled", label: "Scheduled", test: (order) => Boolean(order.scheduledFor) },
];

export const CANCEL_REASONS = ["Item sold out", "Kitchen closing", "Customer asked"];

export const isDelivery = (order) => order.type === "delivery";

export const readyStatus = (order) =>
  isDelivery(order) ? "Ready for dispatch" : "Ready for pickup";

// Sent to the kitchen and waiting for the chef to mark it ready.
export { inKitchen };

export const KITCHEN_WAITING_LABEL = "In the kitchen · waiting for the chef";

// The card's main button: its label and what it does. `kitchen: true`
// sends the order to the kitchen; otherwise `status` is where it moves.
// No button when someone else moves the order on: the chef (in the
// kitchen) or the rider (a delivery that's ready or on the way: the board
// only assigns the rider, and the rider marks it delivered).
export const nextStep = (order) => {
  if (inKitchen(order)) return null;
  switch (order.status) {
    case "Scheduled":
    case "Pending":
      return { label: "Send to kitchen", kitchen: true };
    case "Ready for pickup":
      return { label: "Mark collected", status: "Completed" };
    default:
      return null;
  }
};

// Toast when the chef marks an order ready (Figma "Success — Mark ready").
export const chefReadyMessage = (order) =>
  `${order.code} is ready for ${isDelivery(order) ? "dispatch" : "pickup"} · the chef marked it ready · customer notified`;

// Shown in the toast once a step is done.
export const stepDoneMessage = (order, status) => {
  if (status === "kitchen") return `${order.code} sent to the kitchen`;
  if (status === "Ready for dispatch") return `${order.code} is ready for dispatch · customer notified`;
  if (status === "Ready for pickup") return `${order.code} is ready for pickup · customer notified`;
  if (status === "Completed") {
    return `${order.code} ${isDelivery(order) ? "marked completed" : "collected"}`;
  }
  return `${order.code} updated`;
};

// Cancelling an order on the way is a failed delivery (delivery-failed),
// which only admins and drivers may record; attendants get a 403, so they
// don't see the button. The driver says why in the driver app.
export const cancellable = (order, role) =>
  !["Completed", "Cancelled"].includes(order.status) &&
  !(order.status === "On the way" && role !== "admin");

export const matchesSearch = (order, query) => {
  const q = query.trim().toLowerCase().replace(/^#/, "");
  if (!q) return true;
  return order.id.toLowerCase().includes(q) || order.customer.name.toLowerCase().includes(q);
};

// "For 13:30" on scheduled cards instead of the waiting time.
export const timeLabelFor = (order) =>
  order.status === "Scheduled" && order.scheduledFor
    ? `For ${formatClock(order.scheduledFor)}`
    : undefined;

export const cardState = (order) => {
  if (order.status === "Completed") return "done";
  if (order.isNew) return "new";
  return "default";
};

// Riders' live status. A rider with an order on the way is "On the way"
// whatever the stored status says.
export const ridersWithJobs = (riders, orders) =>
  riders.map((rider) => {
    const job = orders.find(
      (order) => order.riderId === rider.id && order.status === "On the way",
    );
    // fetchRiders works out the status; the board's copy of the orders can
    // be a moment newer, so an order on the way wins.
    if (job) return { ...rider, status: "On the way", job };
    // Assigned but not picked up yet: still at the kitchen, not free.
    const pickup = orders.find(
      (order) => order.riderId === rider.id && order.status === "Ready for dispatch",
    );
    return pickup ? { ...rider, pickup } : rider;
  });

// Straight-line distance in km between two { lat, lng } points.
const distanceKm = (a, b) => {
  const rad = (deg) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
};

// Rough minutes to the drop-off for a bike in town (~18 km/h, roads ~1.3×
// the straight line). A guide for staff, not a promise to the customer.
export const minutesToDropOff = (fix, dropOff) =>
  fix && dropOff ? Math.max(1, Math.round(((distanceKm(fix, dropOff) * 1.3) / 18) * 60)) : null;

// Drop-off pins for drivers who are carrying an order.
export const dropOffsFor = (drivers) =>
  drivers
    .filter((driver) => driver.job?.dropOff)
    .map((driver) => ({ id: driver.job.id, code: driver.job.code, ...driver.job.dropOff }));

// Nigerian 0803… numbers → 234803… for wa.me links.
export const whatsappLink = (phone) =>
  `https://wa.me/${phone.replace(/\D/g, "").replace(/^0/, "234")}`;
