// Pill buttons from Figma's Button component: Red = primary action,
// Ink = secondary, Ghost = outline on light backgrounds. Use these classes
// on a <button> or a router <Link>.
const base =
  "inline-flex items-center justify-center gap-2 rounded-full px-[25px] py-4 text-base font-bold whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-50";

export const buttonStyles = {
  red: `${base} bg-tomato text-cream-light shadow-[0_12px_13px_rgba(215,38,30,0.45)] hover:brightness-110`,
  ink: `${base} bg-ink text-cream-light hover:bg-card`,
  ghost: `${base} border-2 border-ink bg-transparent text-ink hover:bg-sand/60`,
};
