import { withChoices } from "../../lib/api";
import { CUSTOM_PLATE_ID, plateAnchor } from "../../lib/customPlate";
import { countedNames, formatNaira } from "../../lib/format";
import { needsPack } from "../../lib/packs";

// Rules for the Pickup counter till: what a ticket line costs, how it reads,
// how many take-away packs it needs and what gets sent to the kitchen.
//
// A ticket line is one of:
//   { key, dishId, kind: "plate", proteinIds: [], sideIds: [], note }
//       a dish with choices; each plate is its own line (P1, P2…). An id
//       twice in proteinIds or sideIds is two portions of it (2× Chicken):
//       each is charged and counts toward the group's max, as on the API.
//       A custom plate (dishId CUSTOM_PLATE_ID) also has portionIds: the
//       dishes on it, an id once per portion, or none (just protein or sides).
//   { key, dishId, kind: "qty", qty }
//       a dish with no choices (drinks, sides), counted

// Until the kitchen reports its own times, the till shows this estimate.
// Matches the 25 min average pickup customers are told on the site.
export const KITCHEN_MINUTES = 25;

// Figma "Plate options": "Sides · Pick up to 3". The live menu sets its own
// limits on each group (the owner's, on Menu and stock); this is only for
// sample dishes that carry none.
export const MAX_SIDES = 3;

// How many proteins and sides a plate of this dish needs and allows, from
// the menu's groups: { min, max } with max null for no limit.
export const proteinRule = (dish) =>
  dish.proteinRule ?? { min: dish.proteins?.length ? 1 : 0, max: null };
export const sideRule = (dish) => dish.sideRule ?? { min: 0, max: MAX_SIDES };

// "Required · pick 1", "Required · pick at least 1", "Pick up to 3".
export const ruleText = ({ min, max }) => {
  if (min > 0) {
    if (max === min) return `Required · pick ${min}`;
    if (max === null) return `Required · pick at least ${min}`;
    return `Required · pick ${min}–${max}`;
  }
  return max === null ? "Pick any" : `Pick up to ${max}`;
};

// A tap on a choice: pick it, or take it off. With one allowed (max 1) a
// tap swaps the pick, like a radio button; when the plate is full the tap
// does nothing.
export const togglePick = (picked, id, { max }) => {
  if (picked.includes(id)) return picked.filter((entry) => entry !== id);
  if (max === 1) return [id];
  if (max !== null && picked.length >= max) return picked;
  return [...picked, id];
};

// Portions of one choice on a plate.
export const portionsOf = (picked, id) => picked.filter((entry) => entry === id).length;

// The + on a picked choice: one more portion, unless the group is full.
export const addPortion = (picked, id, { max }) =>
  max !== null && picked.length >= max ? picked : [...picked, id];

// The −: one portion fewer (the last one takes the pick off).
export const removePortion = (picked, id) => {
  const at = picked.lastIndexOf(id);
  return at === -1 ? picked : [...picked.slice(0, at), ...picked.slice(at + 1)];
};

export const PAYMENT_METHODS = [
  { id: "cash", label: "Cash" },
  { id: "transfer", label: "Transfer" },
  { id: "pos", label: "POS card" },
];

export const paymentLabel = (method) =>
  PAYMENT_METHODS.find((entry) => entry.id === method)?.label ?? "Cash";

export const isCustomPlate = (dish) => dish.id === CUSTOM_PLATE_ID;

// Dishes with a protein, sides or extra portions to choose open the plate
// options.
export const hasChoices = (dish) =>
  isCustomPlate(dish) || Boolean(dish.proteins?.length || dish.extras?.length || dish.extraPortions?.length);

export const isAvailable = (option) => option.stock !== "sold-out";

// The pack rule itself lives in lib/packs (shared with the sample data).
// The menu's own setting when it has one (admins' menu), else the rule.
export const dishNeedsPack = (dish) => dish.needsPack ?? needsPack(dish.category);

let keyCount = 0;
export const newKey = () => {
  keyCount += 1;
  return `line-${keyCount}`;
};

// A plate can have more than one protein (e.g. chicken and turkey); each
// one adds its price. portionIds are a custom plate's dishes; extraIds are portions of other dishes on the same
// plate; ownPack means the customer brought a pack, so none is charged.
export const emptyPlate = () => ({
  portionIds: [],
  proteinIds: [],
  sideIds: [],
  extraIds: [],
  ownPack: false,
  note: "",
});

// An extra portion can be any dish in the list, as many times as they like.
export const EXTRA_LIMITS = { min: 0, max: null };

// The picks in the menu's order, once per portion.
const picked = (options, ids) =>
  options.flatMap((option) => Array.from({ length: portionsOf(ids, option.id) }, () => option));

const pickedPortions = (dish, plate) => picked(dish.portions ?? [], plate.portionIds ?? []);

const anchorOf = (dish) => plateAnchor(dish.portions.map((portion) => portion.dish));

/**
 * What this plate offers: the dish itself, or for a custom plate the
 * proteins, sides and pack of the dishes on it. Dishes share groups, so each
 * counts once. With no dish on it, it offers what the dish it's filed under
 * does, none of it required. A pick the plate doesn't offer any more is
 * neither charged nor sent.
 */
export const choicesFor = (dish, plate) => {
  if (!isCustomPlate(dish)) return dish;
  const onPlate = pickedPortions(dish, plate);
  const dishes = onPlate.length ? onPlate.map((portion) => portion.dish) : [anchorOf(dish)];
  const groups = new Map(
    dishes
      .flatMap((entry) => entry.optionGroups ?? [])
      .map((group) => [group.id, onPlate.length ? group : { ...group, min: 0 }]),
  );
  return { ...withChoices(dish, [...groups.values()]), needsPack: dishes.some(dishNeedsPack) };
};

const pickedProteins = (dish, plate) =>
  picked(choicesFor(dish, plate).proteins ?? [], plate.proteinIds);

const pickedSides = (dish, plate) => picked(choicesFor(dish, plate).extras ?? [], plate.sideIds);

const pickedExtras = (dish, plate) => picked(dish.extraPortions ?? [], plate.extraIds);

export const extrasSummary = (dish, plate) =>
  countedNames(pickedExtras(dish, plate).map((extra) => extra.name));

const sumPrices = (options) => options.reduce((sum, option) => sum + option.price, 0);

export const platePrice = (dish, plate) =>
  (isCustomPlate(dish) ? sumPrices(pickedPortions(dish, plate)) : dish.price) +
  sumPrices(pickedProteins(dish, plate)) +
  sumPrices(pickedSides(dish, plate)) +
  sumPrices(pickedExtras(dish, plate));

// "2× Chicken, Turkey · Dodo, Boiled egg", or "No sides added".
export const plateSummary = (dish, plate) => {
  const proteins = pickedProteins(dish, plate).map((protein) => protein.name);
  const sides = pickedSides(dish, plate).map((side) => side.name);
  const parts = [];
  if (isCustomPlate(dish)) {
    const portions = pickedPortions(dish, plate).map((portion) => portion.name);
    if (!portions.length && !proteins.length && !sides.length) return "Pick something";
    if (portions.length) parts.push(countedNames(portions));
  }
  if (proteins.length) parts.push(countedNames(proteins));
  if (sides.length) parts.push(countedNames(sides));
  const extras = extrasSummary(dish, plate);
  if (extras) parts.push(`Extra: ${extras}`);
  if (!parts.length) {
    if (proteinRule(dish).min > 0) return "Pick a protein";
    return dish.extras?.length ? "No sides added" : "Nothing added";
  }
  return parts.join(" · ");
};

// A plate is ready to add once it has the picks its groups require. A custom
// plate needs something on it that costs something: a dish, protein or side.
export const plateComplete = (dish, plate) => {
  const choices = choicesFor(dish, plate);
  return (
    (!isCustomPlate(dish) || platePrice(dish, plate) > 0) &&
    pickedProteins(dish, plate).length >= proteinRule(choices).min &&
    pickedSides(dish, plate).length >= sideRule(choices).min
  );
};

export const linePrice = (dish, line) =>
  line.kind === "plate" ? platePrice(dish, line) : dish.price * line.qty;

export const lineCount = (line) => (line.kind === "plate" ? 1 : line.qty);

// How many of a dish are on the ticket (the "×2" on its tile).
export const countInTicket = (lines, dishId) =>
  lines.filter((line) => line.dishId === dishId).reduce((sum, line) => sum + lineCount(line), 0);

export const ticketTotals = (lines, dishById, packPrice) => {
  let subtotal = 0;
  let packs = 0;
  lines.forEach((line) => {
    const dish = dishById[line.dishId];
    if (!dish) return;
    subtotal += linePrice(dish, line);
    if (dishNeedsPack(choicesFor(dish, line)) && !line.ownPack) packs += lineCount(line);
  });
  const packsTotal = packs * packPrice;
  return { subtotal, packs, packsTotal, total: subtotal + packsTotal };
};

// Labels P1, P2… for plate lines, in ticket order.
export const plateLabels = (lines) => {
  const labels = {};
  let n = 0;
  lines.forEach((line) => {
    if (line.kind === "plate") {
      n += 1;
      labels[line.key] = `P${n}`;
    }
  });
  return labels;
};

// The kitchen reads "Own pack" with the plate's note, so it isn't packed.
const OWN_PACK_NOTE = "Own pack";
const plateNote = (line) =>
  [line.ownPack ? OWN_PACK_NOTE : null, line.note?.trim()].filter(Boolean).join(" · ");

// What the kitchen gets: one item per plate, one per counted dish. A plate
// carries its picks' ids and its note, which the API keeps on the line.
export const ticketItems = (lines, dishById) =>
  lines
    .map((line) => {
      const dish = dishById[line.dishId];
      if (!dish) return null;
      // A custom plate is filed under the first dish on it, or with none,
      // the one its picks come from.
      const portionIds = pickedPortions(dish, line).map((portion) => portion.id);
      return line.kind === "plate"
        ? {
            menuItemId: isCustomPlate(dish) ? (portionIds[0] ?? anchorOf(dish).id) : dish.id,
            ...(isCustomPlate(dish) ? { portionIds } : {}),
            qty: 1,
            name: dish.name,
            options: plateSummary(dish, line),
            optionIds: [
              ...pickedProteins(dish, line).map((option) => option.id),
              ...pickedSides(dish, line).map((option) => option.id),
            ],
            extraPortionIds: pickedExtras(dish, line).map((extra) => extra.id),
            ownPack: Boolean(line.ownPack),
            note: plateNote(line),
            price: platePrice(dish, line),
          }
        : { menuItemId: dish.id, qty: line.qty, name: dish.name, options: "", price: dish.price * line.qty };
    })
    .filter(Boolean);

// Plate notes, joined for the kitchen: "P1: less pepper".
export const kitchenNotes = (lines) => {
  const labels = plateLabels(lines);
  return lines
    .filter((line) => line.kind === "plate" && plateNote(line))
    .map((line) => `${labels[line.key]}: ${plateNote(line)}`);
};

// The "ready" SMS number is optional. If given, it must be a Nigerian
// mobile: 11 digits like 0803 444 8899 (or +234 803 …).
export const phoneProblem = (phone) => {
  if (!phone.trim()) return null;
  const problem = "Enter an 11-digit mobile number, like 0803 444 8899, or leave it empty";
  // Only digits, spaces, + ( ) and - are allowed; "abc" is a mistake, not
  // an empty field.
  if (/[^\d\s+()-]/.test(phone)) return problem;
  const digits = phone.replace(/\D/g, "");
  const local = digits.startsWith("234") ? `0${digits.slice(3)}` : digits;
  return /^0[789][01]\d{8}$/.test(local) ? null : problem;
};

// "2× Smoky jollof & chicken, 1× Chilled zobo" for the Order sent summary.
export const orderSummary = (items) => {
  const counts = new Map();
  items.forEach((item) => counts.set(item.name, (counts.get(item.name) ?? 0) + item.qty));
  return [...counts].map(([name, qty]) => `${qty}× ${name}`).join(", ");
};

// Quick amounts on the cash pad: exact, then the next ₦1,000, ₦5,000 and
// ₦10,000 strictly above the total (₦11,900 → 12,000 · 15,000 · 20,000;
// a round ₦10,000 → 11,000 · 15,000 · 20,000).
// The API refuses cash more than this over the total (a typo, most likely:
// ₦50,000 for ₦5,000), so the till catches it first.
export const MAX_CASH_OVER = 10000;

export const cashSuggestions = (total) => {
  const steps = [1000, 5000, 10000].map((step) => (Math.floor(total / step) + 1) * step);
  const unique = [...new Set(steps)];
  return [{ label: `Exact ${formatNaira(total)}`, amount: total }].concat(
    unique.map((amount) => ({ label: formatNaira(amount), amount })),
  );
};

// ── Pickup queue ─────────────────────────────────────────────────────────

// The number called at the window: "029" for walk-ins, "1050" for online.
export const queueNumber = (order) =>
  order.walkIn ? order.ticketNumber : order.id.replace(/^\D+-?/, "");

export const isPickup = (order) => order.type === "pickup";

export const readyAt = (order) =>
  [...order.history].reverse().find((entry) => entry.status === "Ready for pickup")?.at ??
  order.placedAt;

// "Paid · cash", "Paid online", or the money still to collect.
export const collectLine = (order) => {
  if (order.payment === "Pay on pickup") {
    return { due: true, text: `Collect ${formatNaira(order.total)} · cash` };
  }
  // How a walk-in was paid is only known on the till that took it.
  if (order.walkIn && order.paymentMethod) {
    return { due: false, text: `Paid · ${paymentLabel(order.paymentMethod).toLowerCase()}` };
  }
  if (order.walkIn) return { due: false, text: "Paid at the counter" };
  return { due: false, text: order.payment };
};

// Minutes left on an order in the kitchen (at least 1 while it's cooking).
export const minutesLeft = (order, now) => {
  if (!order.sentToKitchenAt) return null;
  // The page's clock ticks every 30s, so it can be a moment behind an order
  // sent just now; never count that as negative time.
  const spent = Math.max(0, Math.floor((now - Date.parse(order.sentToKitchenAt)) / 60000));
  return Math.max(1, KITCHEN_MINUTES - spent);
};

// Walk-ins don't have to give a name; show their ticket instead.
export const customerName = (order) =>
  order.walkIn && order.customer.name === "Walk-in" ? `Ticket ${order.code}` : order.customer.name;

// Plates of the same dish are separate items; the queue counts them together.
export const itemsLine = (order) => orderSummary(order.items);
