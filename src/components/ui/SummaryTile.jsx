import React from "react";

// Figma "Summary tile" (444:10767): the number cards at the top of Live
// orders, Sales analytics and Customers. `change` and `compare` are
// optional; `trend` "up" is green, "down" is red.
const SummaryTile = ({ label, value, change, trend = "up", compare }) => (
  <div className="flex min-w-0 flex-col gap-1.5 rounded-[20px] bg-cream-light p-5">
    <p className="text-sm font-semibold text-muted">{label}</p>
    <p className="truncate font-display text-[30px] leading-tight font-extrabold">
      {value}
    </p>
    {(change || compare) && (
      <div className="flex items-center gap-1.5">
        {change && (
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-bold text-cream-light ${
              trend === "down" ? "bg-tomato" : "bg-leaf"
            }`}
          >
            <span aria-hidden="true">{trend === "down" ? "▼ " : "▲ "}</span>
            <span className="sr-only">{trend === "down" ? "Down " : "Up "}</span>
            {change}
          </span>
        )}
        {compare && <span className="text-xs text-muted">{compare}</span>}
      </div>
    )}
  </div>
);

export default SummaryTile;
