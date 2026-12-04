// Figma "Big button" for the rider app: full width, tall, large text, so it
// can be hit with a thumb while holding a helmet. Add a colour class.
export const bigButton =
  "flex w-full items-center justify-center rounded-[20px] p-5 font-display text-[22px] font-extrabold outline-none transition focus-visible:ring-4 focus-visible:ring-ink/30 disabled:opacity-60";

// "0800 000 0101" → "2348000000101" for tel: and WhatsApp links.
export const internationalPhone = (phone) => {
  const digits = phone.replace(/\D/g, "");
  return digits.startsWith("0") ? `234${digits.slice(1)}` : digits;
};

// "2× Shawarma · 1× Chapman"
export const itemsLine = (items) =>
  items.map((item) => `${item.qty}× ${item.name}`).join("  ·  ");

export const itemCount = (items) => items.reduce((sum, item) => sum + item.qty, 0);
