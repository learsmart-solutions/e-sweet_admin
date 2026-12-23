import { needsPack } from "../../lib/packs";
// Plain rules for Menu and stock, kept apart from the screens so they're
// easy to read and test.

// Who can add dishes, change names, prices, descriptions and photos, and
// switch dishes to sold out. The API only lets admins change the menu
// (sold out included); everyone else who opens Menu sees it read-only.
const MENU_EDITORS = ["admin"];
export const canEditMenu = (role) => MENU_EDITORS.includes(role);

export const MAX_NAME = 60;
export const MAX_DESCRIPTION = 140;
export const MAX_PRICE = 1_000_000;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export const isInStock = (option) => (option.stock ?? "in-stock") !== "sold-out";

// ── The table ───────────────────────────────────────────────────────────

const matches = (dish, query) => {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [dish.name, dish.description, dish.category].some((text) =>
    text?.toLowerCase().includes(needle),
  );
};

// category: "all" or one of the categories.
export const filterDishes = (menu, { category, query }) =>
  menu.filter(
    (dish) => (category === "all" || dish.category === category) && matches(dish, query),
  );

// { all: 15, "Rice & Pasta": 3, … } for the chips.
export const categoryCounts = (menu, categories) => {
  const counts = { all: menu.length };
  categories.forEach((category) => {
    counts[category] = menu.filter((dish) => dish.category === category).length;
  });
  return counts;
};

// "15 dishes · 2 sold out · 1 off menu"
export const menuSummary = (menu) => {
  const soldOut = menu.filter((dish) => dish.stock === "sold-out").length;
  const hidden = menu.filter((dish) => dish.stock === "hidden").length;
  return [
    `${menu.length} ${menu.length === 1 ? "dish" : "dishes"}`,
    soldOut ? `${soldOut} sold out` : null,
    hidden ? `${hidden} off menu` : null,
  ]
    .filter(Boolean)
    .join(" · ");
};

// ── Sides and proteins ──────────────────────────────────────────────────

// The option groups as the menu shows them to staff who can't change them
// (attendants, chefs): each group once, from the dishes that offer it, with
// those dishes' ids. Admins get the full list from fetchOptionGroups.
export const groupsFromMenu = (menu) => {
  const byId = new Map();
  menu.forEach((dish) => {
    (dish.optionGroups ?? []).forEach((group) => {
      const known = byId.get(group.id);
      if (known) known.dishIds.push(dish.id);
      else byId.set(group.id, { ...group, archived: false, dishIds: [dish.id] });
    });
  });
  return [...byId.values()];
};

// "Required · pick 1", "Required · pick at least 1", "Optional · up to 3".
export const groupRuleText = ({ min, max }) => {
  if (min > 0) {
    if (max === min) return `Required · pick ${min}`;
    if (max === null) return `Required · pick at least ${min}`;
    return `Required · pick ${min}–${max}`;
  }
  return max === null ? "Optional · pick any" : `Optional · up to ${max}`;
};

// "Sides" → "side", "Protein" → "protein", for "Add a side".
export const singularOf = (label) => {
  const lower = label.trim().toLowerCase();
  return lower.endsWith("s") && !lower.endsWith("ss") ? lower.slice(0, -1) : lower;
};

export const MAX_OPTION_NAME = 60;
export const MAX_GROUP_LABEL = 40;

// The first problem with a choice's name and price, or null.
//   others: the group's other choices, so a name isn't used twice.
export const optionProblem = ({ name, price }, others = []) => {
  const trimmed = name.trim();
  if (!trimmed) return "Type a name.";
  if (trimmed.length > MAX_OPTION_NAME) return `Keep the name under ${MAX_OPTION_NAME} characters.`;
  if (others.some((option) => option.name.trim().toLowerCase() === trimmed.toLowerCase())) {
    return `${trimmed} is already in this list.`;
  }
  const value = String(price).trim() ? parsePrice(price) : 0;
  if (Number.isNaN(value)) return "Use numbers only for the price, like 500.";
  if (value > MAX_PRICE) return "That price looks too high. Check it.";
  return null;
};

// The dishes a group can go on: plate dishes still on the menu.
export const plateDishes = (menu, isPlateCategory) =>
  menu.filter((dish) => dish.stock !== "hidden" && isPlateCategory(dish.category));

// ── The dish form ───────────────────────────────────────────────────────

// "3,500" / "₦3500" / " 3 500 " → 3500. Anything else → NaN.
export const parsePrice = (text) => {
  const digits = String(text).replace(/[\s,₦]/g, "");
  return /^\d+$/.test(digits) ? Number(digits) : Number.NaN;
};

const naira = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 });
// ── Take-away packs, per category ────────────────────────────────────────
//
// The API keeps needsPack on each dish; a category's setting is what its
// dishes agree on. exceptId leaves out the dish being edited.

// { state: "on" | "off" | "mixed" | null (no dishes), on, total }
export const categoryPacks = (dishes, category, exceptId = null) => {
  const inCategory = dishes.filter((dish) => dish.category === category && dish.id !== exceptId);
  const on = inCategory.filter((dish) => dish.needsPack !== false).length;
  const total = inCategory.length;
  const state = !total ? null : on === total ? "on" : on === 0 ? "off" : "mixed";
  return { state, on, total };
};

// Whether a dish put in this category takes a pack: what the category's
// dishes do, or (none yet, or mixed) the usual rule, every dish but drinks.
export const categoryNeedsPack = (dishes, category, exceptId = null) => {
  const { state } = categoryPacks(dishes, category, exceptId);
  return state === "on" ? true : state === "off" ? false : needsPack(category);
};

export const priceText = (price) => (Number.isFinite(price) ? naira.format(price) : "");

export const emptyForm = () => ({
  id: null,
  name: "",
  category: "",
  price: "",
  description: "",
  image: null,
  stock: "in-stock",
  // The sides and proteins groups this dish offers.
  groupIds: [],
});

export const formFromDish = (dish) => ({
  id: dish.id,
  name: dish.name,
  category: dish.category,
  price: priceText(dish.price),
  description: dish.description ?? "",
  image: dish.image ?? null,
  stock: dish.stock,
  groupIds: dish.optionGroupIds ?? [],
});

// What saveDish() takes. Only call it on a form with no errors.
export const dishFromForm = (form) => ({
  id: form.id ?? undefined,
  name: form.name.trim(),
  category: form.category,
  price: parsePrice(form.price),
  description: form.description.trim(),
  image: form.image,
  groupIds: [...form.groupIds].sort(),
});

// Whether saving should change which groups the dish offers.
export const groupsChanged = (form, original) =>
  JSON.stringify([...form.groupIds].sort()) !== JSON.stringify([...original.groupIds].sort());

// Compares what saving would send, so typing "3500" over "3,500" isn't
// counted as a change.
export const isDirty = (form, original) =>
  JSON.stringify(dishFromForm(form)) !== JSON.stringify(dishFromForm(original));

const priceError = (text, { allowZero }) => {
  const value = parsePrice(text);
  if (!String(text).trim()) return allowZero ? null : "Enter the price in naira.";
  if (Number.isNaN(value)) return "Use numbers only, like 3,500.";
  if (!allowZero && value === 0) return "The price can't be ₦0.";
  if (value > MAX_PRICE) return "That price looks too high. Check it.";
  return null;
};

// An extra portion's price: blank is fine (it costs the same as the dish).
export const extraPriceProblem = (text) =>
  String(text).trim() ? priceError(text, { allowZero: false }) : null;

// { name, category, price, description, image }; empty when the form can
// be saved.
export const validateDish = (form) => {
  const errors = {};
  const name = form.name.trim();
  if (!name) errors.name = "Add the dish name.";
  else if (name.length > MAX_NAME) errors.name = `Keep it under ${MAX_NAME} characters.`;
  if (!form.category) errors.category = "Choose a category.";
  const price = priceError(form.price, { allowZero: false });
  if (price) errors.price = price;
  if (form.description.trim().length > MAX_DESCRIPTION) {
    errors.description = `Keep it under ${MAX_DESCRIPTION} characters.`;
  }
  // The API takes a photo as an https link (uploads come later).
  if (form.image && !form.image.startsWith("blob:") && !/^https:\/\/\S+$/.test(form.image)) {
    errors.image = "Use a link that starts with https://.";
  }
  return errors;
};

export const FIELD_ORDER = ["name", "category", "price", "description", "image"];
