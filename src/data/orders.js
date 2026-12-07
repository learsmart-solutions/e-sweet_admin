import { MENU } from "./menu";
import { needsPack } from "../lib/packs";

// Sample orders for Live orders, the Pickup counter, the driver app and
// receipts. Times are set relative to when the page loads so the board
// always looks "live". Read them through src/lib/api.js, not directly.
//
// Order shape (the API should send the same, or we map it in api.js):
//   id, code            "ES-1048", "#ES-1048"
//   type                "delivery" | "pickup"
//   status              "Scheduled" | "Pending" | "Ready for dispatch" |
//                       "Ready for pickup" | "On the way" | "Completed" |
//                       "Cancelled"  (labels match StatusPill)
//   isNew               not opened by an attendant yet (red outline + NEW)
//   sentToKitchenAt     ISO time the attendant pressed "Send to kitchen", else
//                       null. The order stays Pending until the chef marks it ready.
//   placedAt            ISO time
//   scheduledFor        ISO time, Scheduled orders only
//   customerId, customer { name, phone }
//   address, landmark   delivery only
//   items               [{ id, qty, name, options, price }]  price = line total
//   note                kitchen note or ""
//   payment             "Paid online" | "Pay on pickup" | "Paid at counter"
//                       (deliveries are always paid online: drivers never take cash)
//   walkIn, ticketNumber  Pickup counter orders: true and "029" (the number
//                       called at the window). Their id is "W-029".
//   paymentMethod       walk-ins: "cash" | "transfer" | "pos"
//   subtotal, packs, deliveryFee, total   whole naira
//   riderId             delivery orders once a driver is assigned
//   history             [{ status, at }]  for the timeline

export const PACK_PRICE = 200;

const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60000).toISOString();

// Same pack rule as the till (lib/packs): drinks don't need one.
const categoryOf = (name) => MENU.find((dish) => dish.name === name)?.category;

const order = ({ id, minutes, items, type, deliveryFee = 0, ...rest }) => {
  const subtotal = items.reduce((sum, item) => sum + item.price, 0);
  const packs =
    items.filter((item) => needsPack(categoryOf(item.name))).reduce((sum, item) => sum + item.qty, 0) *
    PACK_PRICE;
  const fee = type === "delivery" ? deliveryFee : 0;
  return {
    id,
    code: `#${id}`,
    type,
    placedAt: minutesAgo(minutes),
    items: items.map((item, index) => ({ id: `${id}-${index}`, ...item })),
    subtotal,
    packs,
    deliveryFee: fee,
    total: subtotal + packs + fee,
    isNew: false,
    note: "",
    riderId: null,
    sentToKitchenAt: null,
    ...rest,
    history: [{ status: "Placed", at: minutesAgo(minutes) }, ...(rest.history ?? [])],
  };
};

export const ORDERS = [
  order({
    id: "ES-1051",
    minutes: 1,
    type: "delivery",
    status: "Pending",
    isNew: true,
    customerId: "c-ada",
    customer: { name: "Ada O.", phone: "0800 000 0101" },
    address: "20A Idiroko Road, Sango Otta",
    landmark: "Blue gate opposite the pharmacy",
    items: [
      { qty: 2, name: "Smoky jollof & chicken", options: "chicken · + dodo", price: 8000 },
      { qty: 1, name: "Chilled zobo", options: "50cl", price: 800 },
    ],
    note: "less pepper",
    payment: "Paid online",
    deliveryFee: 1300,
  }),
  order({
    id: "ES-1050",
    minutes: 6,
    type: "pickup",
    status: "Pending",
    // Already with the chef: the second Pending card shows "In the
    // kitchen · waiting for the chef", as in Figma.
    sentToKitchenAt: minutesAgo(4),
    history: [{ status: "Sent to kitchen", at: minutesAgo(4) }],
    customerId: "c-chioma",
    customer: { name: "Chioma E.", phone: "0800 000 0103" },
    items: [
      { qty: 1, name: "Asun rice", options: "+ moi-moi", price: 5200 },
      { qty: 1, name: "Chapman", options: "50cl", price: 1500 },
    ],
    payment: "Paid online",
  }),
  order({
    id: "ES-1048",
    minutes: 9,
    type: "delivery",
    status: "Pending",
    customerId: "c-tunde",
    customer: { name: "Tunde B.", phone: "0800 000 0102" },
    address: "5 Ijoko Road, Ota",
    landmark: "Behind the filling station",
    items: [{ qty: 1, name: "Pounded yam & egusi", options: "goat meat", price: 5200 }],
    payment: "Paid online",
    deliveryFee: 1000,
  }),
  order({
    id: "ES-1046",
    minutes: 16,
    type: "delivery",
    status: "Ready for dispatch",
    customerId: "c-emeka",
    customer: { name: "Emeka N.", phone: "0800 000 0106" },
    address: "3 Oju Ore Estate, Ota",
    landmark: "Close to the market",
    items: [
      { qty: 1, name: "LSS chicken", options: "", price: 4000 },
      { qty: 2, name: "Dodo & pepper dip", options: "", price: 2400 },
    ],
    note: "call when outside",
    payment: "Paid online",
    deliveryFee: 1300,
    history: [{ status: "Ready for dispatch", at: minutesAgo(4) }],
  }),
  order({
    id: "ES-1045",
    minutes: 19,
    type: "pickup",
    status: "Ready for pickup",
    customerId: "c-funke",
    customer: { name: "Funke A.", phone: "0800 000 0105" },
    items: [{ qty: 3, name: "Shawarma", options: "", price: 9000 }],
    payment: "Pay on pickup",
    history: [{ status: "Ready for pickup", at: minutesAgo(6) }],
  }),
  order({
    id: "ES-1043",
    minutes: 31,
    type: "delivery",
    status: "On the way",
    customerId: "c-chioma",
    customer: { name: "Chioma E.", phone: "0800 000 0103" },
    address: "Covenant University, Hall 4",
    landmark: "Main gate pickup",
    items: [
      { qty: 2, name: "Smoky jollof & chicken", options: "turkey", price: 8000 },
      { qty: 2, name: "Fresh juice", options: "orange", price: 1400 },
    ],
    payment: "Paid online",
    deliveryFee: 1000,
    riderId: "r-musa",
    history: [
      { status: "Ready for dispatch", at: minutesAgo(18) },
      { status: "On the way", at: minutesAgo(12) },
    ],
  }),
  order({
    id: "ES-1040",
    minutes: 58,
    type: "pickup",
    status: "Completed",
    customerId: "c-ada",
    customer: { name: "Ada O.", phone: "0800 000 0101" },
    items: [{ qty: 1, name: "Efo riro", options: "", price: 3200 }],
    payment: "Paid at counter",
    history: [
      { status: "Ready for pickup", at: minutesAgo(45) },
      { status: "Completed", at: minutesAgo(38) },
    ],
  }),
  order({
    id: "ES-1038",
    minutes: 72,
    type: "delivery",
    status: "Cancelled",
    customerId: "c-ibrahim",
    customer: { name: "Ibrahim M.", phone: "0800 000 0104" },
    address: "12 Lusada Road, Atan",
    landmark: "Yellow storey building",
    items: [{ qty: 1, name: "Pasta stir-fry", options: "chicken", price: 3800 }],
    payment: "Paid online",
    deliveryFee: 1500,
    history: [{ status: "Cancelled", at: minutesAgo(70) }],
  }),
  order({
    id: "ES-1053",
    minutes: 20,
    type: "pickup",
    status: "Scheduled",
    scheduledFor: minutesAgo(-90),
    customerId: "c-tunde",
    customer: { name: "Tunde B.", phone: "0800 000 0102" },
    items: [{ qty: 4, name: "Smoky jollof & chicken", options: "chicken", price: 14000 }],
    note: "office lunch, pack separately",
    payment: "Paid online",
  }),
  // Walk-ins from the Pickup counter: paid at the window, ready to collect.
  order({
    id: "W-029",
    ticketNumber: "029",
    walkIn: true,
    minutes: 24,
    type: "pickup",
    status: "Ready for pickup",
    customerId: null,
    customer: { name: "Femi T.", phone: "" },
    items: [
      { qty: 2, name: "Spicy moi-moi", options: "", price: 2000 },
      { qty: 1, name: "Dodo & pepper dip", options: "", price: 1200 },
    ],
    payment: "Paid at counter",
    paymentMethod: "cash",
    sentToKitchenAt: minutesAgo(24),
    history: [
      { status: "Sent to kitchen", at: minutesAgo(24) },
      { status: "Ready for pickup", at: minutesAgo(6), by: "chef" },
    ],
  }),
  order({
    id: "W-031",
    ticketNumber: "031",
    walkIn: true,
    minutes: 17,
    type: "pickup",
    status: "Ready for pickup",
    customerId: null,
    customer: { name: "Amaka", phone: "" },
    items: [
      { qty: 1, name: "Shawarma", options: "", price: 3000 },
      { qty: 1, name: "Chapman", options: "50cl", price: 1500 },
    ],
    payment: "Paid at counter",
    paymentMethod: "transfer",
    sentToKitchenAt: minutesAgo(17),
    history: [
      { status: "Sent to kitchen", at: minutesAgo(17) },
      { status: "Ready for pickup", at: minutesAgo(2), by: "chef" },
    ],
  }),

  // Musa's queue for the rider app: ES-1043 above is on the way, then
  // these.
  order({
    id: "ES-1047",
    minutes: 14,
    type: "delivery",
    status: "Ready for dispatch",
    customerId: "c-bisi",
    customer: { name: "Bisi O.", phone: "0800 000 0107" },
    address: "7 Joju Road, Sango Otta",
    landmark: "Yellow bungalow after the mosque",
    items: [
      { qty: 1, name: "Shawarma", options: "", price: 3000 },
      { qty: 1, name: "Chapman", options: "50cl", price: 1500 },
    ],
    payment: "Paid online",
    deliveryFee: 1400,
    riderId: "r-musa",
    history: [{ status: "Ready for dispatch", at: minutesAgo(3) }],
  }),
  order({
    id: "ES-1049",
    minutes: 40,
    type: "delivery",
    status: "Scheduled",
    scheduledFor: minutesAgo(-75),
    customerId: "c-kemi",
    customer: { name: "Kemi A.", phone: "0800 000 0108" },
    address: "Ota Industrial Estate, Gate 2",
    landmark: "Ask for the canteen",
    items: [{ qty: 3, name: "Asun rice", options: "", price: 12600 }],
    payment: "Paid online",
    deliveryFee: 1500,
    riderId: "r-musa",
  }),
  order({
    id: "ES-1033",
    minutes: 150,
    type: "delivery",
    status: "Completed",
    customerId: "c-emeka",
    customer: { name: "Emeka N.", phone: "0800 000 0106" },
    address: "3 Oju Ore Estate, Ota",
    landmark: "Close to the market",
    items: [{ qty: 1, name: "Pounded yam & egusi", options: "chicken", price: 4500 }],
    payment: "Paid online",
    deliveryFee: 1300,
    riderId: "r-musa",
    history: [
      { status: "On the way", at: minutesAgo(130) },
      { status: "Completed", at: minutesAgo(115) },
    ],
  }),
  order({
    id: "ES-1031",
    minutes: 190,
    type: "delivery",
    status: "Completed",
    customerId: "c-chioma",
    customer: { name: "Chioma E.", phone: "0800 000 0103" },
    address: "Covenant University, Hall 4",
    landmark: "Main gate pickup",
    items: [{ qty: 2, name: "LSS chicken", options: "", price: 8000 }],
    payment: "Paid online",
    deliveryFee: 1000,
    riderId: "r-musa",
    history: [
      { status: "On the way", at: minutesAgo(170) },
      { status: "Completed", at: minutesAgo(150) },
    ],
  }),
];
