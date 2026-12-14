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

// Every protein and extra on the menu, once each, in menu order, with how
// many dishes offer it: { proteins: [{ id, name, stock, dishCount }], extras }.
export const menuOptions = (menu) => {
  const collect = (key) => {
    const byId = new Map();
    menu.forEach((dish) => {
      (dish[key] ?? []).forEach((option) => {
        const known = byId.get(option.id);
        if (known) {
          known.dishCount += 1;
          if (!isInStock(option)) known.stock = "sold-out";
        } else {
          byId.set(option.id, {
            id: option.id,
            name: option.name,
            price: option.price,
            stock: isInStock(option) ? "in-stock" : "sold-out",
            dishCount: 1,
          });
        }
      });
    });
    return [...byId.values()];
  };
  return { proteins: collect("proteins"), extras: collect("extras") };
};

// ── The dish form ───────────────────────────────────────────────────────

// "3,500" / "₦3500" / " 3 500 " → 3500. Anything else → NaN.
export const parsePrice = (text) => {
  const digits = String(text).replace(/[\s,₦]/g, "");
  return /^\d+$/.test(digits) ? Number(digits) : Number.NaN;
};

const naira = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 });
export const priceText = (price) => (Number.isFinite(price) ? naira.format(price) : "");

let keyCount = 0;
const newKey = () => {
  keyCount += 1;
  return `option-${keyCount}`;
};

const toFormOption = (option) => ({
  key: newKey(),
  id: option.id,
  name: option.name,
  price: priceText(option.price),
  stock: isInStock(option) ? "in-stock" : "sold-out",
});

export const emptyForm = () => ({
  id: null,
  name: "",
  category: "",
  price: "",
  description: "",
  image: null,
  stock: "in-stock",
  proteins: [],
  extras: [],
});

export const formFromDish = (dish) => ({
  id: dish.id,
  name: dish.name,
  category: dish.category,
  price: priceText(dish.price),
  description: dish.description ?? "",
  image: dish.image ?? null,
  stock: dish.stock,
  proteins: (dish.proteins ?? []).map(toFormOption),
  extras: (dish.extras ?? []).map(toFormOption),
});

// What saveDish() takes. Only call it on a form with no errors.
export const dishFromForm = (form) => {
  const toOption = (option) => ({
    id: option.id,
    name: option.name.trim(),
    price: parsePrice(option.price || "0"),
    stock: option.stock,
  });
  return {
    id: form.id ?? undefined,
    name: form.name.trim(),
    category: form.category,
    price: parsePrice(form.price),
    description: form.description.trim(),
    image: form.image,
    proteins: form.proteins.map(toOption),
    extras: form.extras.map(toOption),
  };
};

// Compares what saving would send, so typing "3500" over "3,500" isn't
// counted as a change.
export const isDirty = (form, original) =>
  JSON.stringify(dishFromForm(form)) !== JSON.stringify(dishFromForm(original));

// A new protein or extra typed on a dish. If the menu already has one with
// that name it reuses its id and stock, so "Chicken" sold out on the
// Proteins & extras card covers this dish too. Otherwise id is null and
// saveDish() picks one that no other option on the menu uses, so "Goat"
// can't take the id of "Goat meat" and share its stock.
export const newOption = (name, price, known = []) => {
  const trimmed = name.trim();
  const match = known.find((option) => option.name.toLowerCase() === trimmed.toLowerCase());
  return {
    key: newKey(),
    id: match?.id ?? null,
    name: match?.name ?? trimmed,
    price,
    stock: match?.stock ?? "in-stock",
  };
};

// The first problem with a new option's name, or null.
export const optionNameError = (name, list) => {
  const trimmed = name.trim();
  if (!trimmed) return "Type a name.";
  if (list.some((option) => option.name.trim().toLowerCase() === trimmed.toLowerCase())) {
    return `${trimmed} is already on this dish.`;
  }
  return null;
};

const priceError = (text, { allowZero }) => {
  const value = parsePrice(text);
  if (!String(text).trim()) return allowZero ? null : "Enter the price in naira.";
  if (Number.isNaN(value)) return "Use numbers only, like 3,500.";
  if (!allowZero && value === 0) return "The price can't be ₦0.";
  if (value > MAX_PRICE) return "That price looks too high. Check it.";
  return null;
};

// { name, category, price, description, options: { [key]: message } };
// empty when the form can be saved.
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
  const options = {};
  [...form.proteins, ...form.extras].forEach((option) => {
    const problem = priceError(option.price, { allowZero: true });
    if (problem) options[option.key] = problem;
  });
  if (Object.keys(options).length) errors.options = options;
  return errors;
};

export const FIELD_ORDER = ["name", "category", "price", "description", "image", "options"];
