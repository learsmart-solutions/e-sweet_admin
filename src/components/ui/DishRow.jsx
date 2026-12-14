import React from "react";
import Switch from "./Switch";
import { formatChoices, formatNaira } from "../../lib/format";
import eyeOffIcon from "../../assets/icons/eye-off.svg";
import moreIcon from "../../assets/icons/more.svg";

// Figma "Table row · Dish" (449:12369), for Menu and stock. Use it under a
// <DataTable>-style header with columns Dish · Category · Price · Choices ·
// Stock. The switch flips "In stock" / "Sold out"; hidden dishes (off the
// menu) show "Off menu" and a Hidden tag.
//
// Props: dish (from lib/api.js), onStockChange(inStock) (leave it out for
// roles that can't change stock: the switch shows but can't be used), onMore()
// (leave it out to hide the ⋯ button, e.g. for roles that can't edit),
// moreLabel (the ⋯ button's name), busy (switch off while saving).
const STOCK_TEXT = {
  "in-stock": { label: "In stock", className: "text-leaf" },
  "sold-out": { label: "Sold out", className: "text-tomato" },
  hidden: { label: "Off menu", className: "text-muted" },
};

const DishRow = ({ dish, onStockChange, onMore, moreLabel, busy = false }) => {
  const dimmed = dish.stock !== "in-stock";
  const stock = STOCK_TEXT[dish.stock];

  return (
    <div className="flex h-[72px] items-center gap-3.5 border-b border-sand bg-cream-light px-4">
      <span
        className={`grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-sand ${
          dimmed ? "opacity-50" : ""
        }`}
      >
        {dish.image ? (
          <img src={dish.image} alt="" width="44" height="44" className="size-11 object-cover" />
        ) : (
          <span aria-hidden="true" className="font-display text-lg font-extrabold text-muted">
            {dish.name.charAt(0)}
          </span>
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <p className="truncate text-[15px] font-bold">{dish.name}</p>
          {dish.stock === "hidden" && (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-sand px-2 py-0.5 text-[11px] font-bold text-muted">
              <img src={eyeOffIcon} alt="" width="12" height="12" />
              Hidden
            </span>
          )}
        </div>
        <p className="truncate text-xs text-muted">{dish.description}</p>
      </div>
      <p className="w-[100px] shrink-0 truncate text-sm">{dish.category}</p>
      <p className="w-20 shrink-0 text-sm font-semibold">{formatNaira(dish.price)}</p>
      <p className="w-[170px] shrink-0 truncate text-[13px] text-muted">
        {formatChoices(dish)}
      </p>
      <div className="flex w-[116px] shrink-0 items-center gap-2">
        <Switch
          checked={dish.stock === "in-stock"}
          onChange={onStockChange}
          disabled={dish.stock === "hidden" || busy || !onStockChange}
          label={`${dish.name} in stock`}
        />
        <span className={`text-[13px] font-bold ${stock.className}`}>{stock.label}</span>
      </div>
      {onMore ? (
        <button
          type="button"
          onClick={onMore}
          aria-label={moreLabel ?? `More for ${dish.name}`}
          className="grid size-8 shrink-0 place-items-center rounded-full outline-none hover:bg-sand focus-visible:ring-2 focus-visible:ring-tomato"
        >
          <img src={moreIcon} alt="" width="20" height="20" />
        </button>
      ) : (
        <span aria-hidden="true" className="size-8 shrink-0" />
      )}
    </div>
  );
};

export default DishRow;
