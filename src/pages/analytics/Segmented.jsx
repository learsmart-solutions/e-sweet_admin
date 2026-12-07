import React from "react";

// Figma's small two-way toggle on the analytics cards ("By day / By hour",
// "Best sellers / Slowest sellers"): a cream track, the picked one in ink.
const Segmented = ({ label, options, value, onChange }) => (
  <div role="radiogroup" aria-label={label} className="flex shrink-0 rounded-full bg-cream p-[3px]">
    {options.map((option) => {
      const selected = option.id === value;
      return (
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={selected}
          onClick={() => onChange(option.id)}
          className={`rounded-full px-3 py-1.5 text-xs font-bold whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-tomato ${
            selected ? "bg-ink text-cream-light" : "text-muted hover:text-ink"
          }`}
        >
          {option.label}
        </button>
      );
    })}
  </div>
);

export default Segmented;
