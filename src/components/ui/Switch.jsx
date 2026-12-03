import React from "react";

// Figma "Switch" (431:10537, shared from the Settings page): red when on,
// sand with an ink outline when off. Always give it a `label` so screen
// readers say what it switches.
const Switch = ({ checked, onChange, label, disabled = false }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`relative h-[26px] w-11 shrink-0 rounded-full border-[1.5px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
      checked ? "border-tomato bg-tomato" : "border-ink bg-sand"
    }`}
  >
    <span
      aria-hidden="true"
      className={`absolute top-1/2 size-5 -translate-y-1/2 rounded-full bg-cream-light shadow-sm transition-[left] ${
        checked ? "left-[19px]" : "left-0.5"
      }`}
    />
  </button>
);

export default Switch;
