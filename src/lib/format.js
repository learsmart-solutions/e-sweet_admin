// Formatting shared by every page, so money and times read the same
// everywhere in the dashboard.

const naira = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 });

// 9700 → "₦9,700"
export const formatNaira = (amount) => `₦${naira.format(amount)}`;

// 9700 → "9,700" (the thermal receipt prints item prices without ₦)
export const formatAmount = (amount) => naira.format(amount);

// For amounts that can carry kobo (Paystack's fee, and a total that
// includes it): 227.5 → "227.50", 300 → "300". Whole naira read the same
// as formatAmount.
const nairaAndKobo = new Intl.NumberFormat("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const formatAmountKobo = (amount) =>
  Number.isInteger(amount) ? naira.format(amount) : nairaAndKobo.format(amount);

// 7512.5 → "₦7,512.50", 7300 → "₦7,300"
export const formatNairaKobo = (amount) => `₦${formatAmountKobo(amount)}`;

// Minutes since `isoTime`, as shown on order cards: "Just now", "4 min",
// "1 h 05".
export const formatWaiting = (isoTime, now = Date.now()) => {
  const minutes = Math.max(0, Math.floor((now - Date.parse(isoTime)) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours} h ${String(minutes % 60).padStart(2, "0")}`;
};

// "12:01"
export const formatClock = (isoTime) =>
  new Date(isoTime).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });

// A dish's choices for the menu table: "Protein · Sides" (the groups the
// live menu offers on it), "Protein (pick at least 1) · 3 extras" for sample
// dishes, or "—" when there are none (Figma).
// "2× Chicken, Dodo" for ["Chicken", "Chicken", "Dodo"]: a pick sent more
// than once is that many portions.
export const countedNames = (names) => {
  const counts = new Map();
  names.forEach((name) => counts.set(name, (counts.get(name) ?? 0) + 1));
  return [...counts].map(([name, count]) => (count > 1 ? `${count}× ${name}` : name)).join(", ");
};

export const formatChoices = (dish) =>
  dish.optionGroups?.length
    ? dish.optionGroups.map((group) => group.label).join(" · ")
    : [
        dish.proteins?.length ? "Protein (pick at least 1)" : null,
        dish.extras?.length ? `${dish.extras.length} extras` : null,
      ]
        .filter(Boolean)
        .join(" · ") || "—";

// "Friday 21 Nov"
export const formatDay = (isoTime) =>
  new Date(isoTime).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "short",
  });
