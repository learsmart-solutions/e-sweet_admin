import React from "react";

// Figma "Empty state" (shared with the Settings page): a dashed card with a
// round icon, a title, a line of help and an optional action. Used for
// empty lists, no results, no permission and errors.
const EmptyState = ({ icon, title, children, action }) => (
  <div className="flex w-full max-w-[460px] flex-col items-center gap-3 rounded-[20px] border-[1.5px] border-dashed border-sand bg-cream-light px-6 py-8 text-center">
    {icon && (
      <span className="grid size-[88px] place-items-center rounded-full bg-sand">
        <img src={icon} alt="" width="40" height="40" className="size-10" />
      </span>
    )}
    <h2 className="font-display text-xl font-extrabold">{title}</h2>
    {children && <p className="text-sm leading-5 text-muted">{children}</p>}
    {action}
  </div>
);

export default EmptyState;
