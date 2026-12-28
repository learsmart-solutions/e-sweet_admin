// "Build your own plate" at the till: one plate made of portions (1× jollof
// rice, 2× fried rice) with proteins and sides. Every portion costs its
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
export const PORTION_LIMITS = { min: 1, max: 10 };

/**
 * The entry the till lists beside its dishes, or null when no dish can be a
 * portion. image: the photo set for it on Menu, else its first dish's.
 */
export const customPlateDish = (dishes, image = null) => {
  const portions = dishes.filter((dish) => dish.customPlate && dish.stock !== "hidden");
  if (!portions.length) return null;
  const onSale = portions.filter((dish) => dish.stock === "in-stock");
  return {
    id: CUSTOM_PLATE_ID,
    name: CUSTOM_PLATE_NAME,
    tileName: "Build your own plate",
    category: portions[0].category,
    image: image ?? portions[0].image,
    // "From": the cheapest portion that can be had today.
    price: Math.min(...(onSale.length ? onSale : portions).map((dish) => dish.extraPortionPrice)),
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
