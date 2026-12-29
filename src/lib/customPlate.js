// "Build your own plate" at the till: one plate made of portions (1× jollof
// rice, 2× fried rice) with proteins and sides, or with no dish at all, just
// protein or sides. Every portion costs its
// dish's extra portion price (Menu and stock), and no dish is charged at
// its full price. The API says which dishes can be a portion (`customPlate`
// on the menu: that price is set); with none, or an API from before custom
// plates, the till doesn't offer it.

// Not a dish on the menu: the till's own entry.
export const CUSTOM_PLATE_ID = "custom-plate";
// The name the API saves the line under, and the label its portions carry.
export const CUSTOM_PLATE_NAME = "Custom plate";
export const PORTION_LABEL = "Portion";

// The API's limits on one plate.
export const PORTION_LIMITS = { min: 0, max: 10 };

/** The entry the till lists beside its dishes, or null when no dish can be a portion. */
export const customPlateDish = (dishes) => {
  const portions = dishes.filter((dish) => dish.customPlate && dish.stock !== "hidden");
  if (!portions.length) return null;
  // What can go on one today: portions, proteins and sides, by price.
  const priced = [
    ...portions.map((dish) => ({ price: dish.extraPortionPrice, stock: dish.stock })),
    ...(plateAnchor(portions).optionGroups ?? []).flatMap((group) => group.options),
  ].filter((entry) => entry.price > 0);
  const onSale = priced.filter((entry) => entry.stock === "in-stock");
  return {
    id: CUSTOM_PLATE_ID,
    name: CUSTOM_PLATE_NAME,
    tileName: "Build your own plate",
    category: portions[0].category,
    image: portions[0].image,
    // "From": the cheapest portion that can be had today.
    price: Math.min(...(onSale.length ? onSale : priced).map((entry) => entry.price)),
    stock: onSale.length ? "in-stock" : "sold-out",
    portions: portions.map((dish) => ({
      id: dish.id,
      name: dish.name,
      price: dish.extraPortionPrice,
      stock: dish.stock,
      dish,
    })),
  };
};

/**
 * Whether an order's line is a custom plate, not the dish it's filed under.
 * One with no dish on it has no portions, only its name to tell by.
 */
export const isCustomPlateLine = (item) =>
  item.name === CUSTOM_PLATE_NAME ||
  (item.options ?? []).some((option) => option.groupLabel === PORTION_LABEL);

/**
 * The dish a plate with no dish on it is filed under: its groups are what
 * can be picked, so the one that offers the most.
 */
export const plateAnchor = (dishes) =>
  dishes.reduce((best, dish) =>
    (dish.optionGroups?.length ?? 0) > (best.optionGroups?.length ?? 0) ? dish : best,
  );
