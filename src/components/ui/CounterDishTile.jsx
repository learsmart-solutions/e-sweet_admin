import React from "react";
import { formatNaira } from "../../lib/format";
import plusIcon from "../../assets/icons/plus.svg";

// Figma "Counter dish tile" (697:17930): a menu tile on the Pickup counter
// till. Tap to add (the page opens Customise when the dish has a required
// protein). `qty` above 0 shows the red outline and "×2"; sold-out tiles
// can't be tapped.
const CounterDishTile = ({ dish, qty = 0, onAdd }) => {
  const soldOut = dish.stock !== "in-stock";
  const inTicket = qty > 0;
  // A custom plate has its own tile name, and costs what is put on it.
  const name = dish.tileName ?? dish.name;
  const price = `${dish.portions ? "From " : ""}${formatNaira(dish.price)}`;

  return (
    <button
      type="button"
      onClick={onAdd}
      disabled={soldOut}
      aria-label={`${name}, ${price}${
        soldOut ? ", sold out" : inTicket ? `, ${qty} in ticket` : ""
      }`}
      className={`flex h-[214px] w-full flex-col gap-2 rounded-[18px] bg-cream-light px-2.5 pt-2.5 pb-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 disabled:cursor-not-allowed ${
        inTicket ? "border-2 border-tomato" : "border border-sand hover:border-ink/40"
      }`}
    >
      <span
        className={`grid h-[110px] w-full shrink-0 place-items-center overflow-hidden rounded-[14px] bg-sand ${
          soldOut ? "opacity-40" : ""
        }`}
      >
        <img src={dish.image} alt="" width="104" height="104" className="size-[104px] object-cover" />
      </span>
      <span className={`w-full truncate text-[13px] font-bold ${soldOut ? "text-muted" : ""}`}>
        {name}
      </span>
      <span className="mt-auto flex w-full items-center gap-1.5">
        <span
          className={`flex-1 font-display text-base font-extrabold ${soldOut ? "text-muted" : ""}`}
        >
          {price}
        </span>
        {soldOut ? (
          <span className="rounded-full bg-sand px-2 py-[3px] text-[11px] font-bold text-muted">
            Sold out
          </span>
        ) : inTicket ? (
          <span className="rounded-full bg-ink px-2.5 py-1 text-[13px] font-bold text-cream-light">
            ×{qty}
          </span>
        ) : (
          <span className="grid size-[30px] place-items-center rounded-full bg-tomato">
            <img src={plusIcon} alt="" width="16" height="16" />
          </span>
        )}
      </span>
    </button>
  );
};

export default CounterDishTile;
