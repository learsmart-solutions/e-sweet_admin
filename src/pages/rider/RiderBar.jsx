import React from "react";
import { initialOf } from "../../lib/session";

// Figma "Rider bar": avatar, name, status line and the big Online switch.
// The switch is locked while the rider is carrying an order, so the
// kitchen never loses track of food that's on the road. (Sign out is on
// the Offline screen.)
const RiderBar = ({ rider, onToggle, busy }) => {
  const online = rider.online;
  const carrying = rider.status === "On the way";
  const firstName = rider.name.split(" ")[0];

  return (
    <header className="flex items-center gap-2.5 bg-ink p-4 text-cream-light">
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-full bg-tomato font-display text-lg font-extrabold"
      >
        {initialOf(rider.name)}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-px">
        <p className="truncate font-display text-lg font-extrabold">{firstName}</p>
        <p className={`truncate text-[13px] font-semibold ${online ? "text-sun" : ""}`}>
          {online ? "Online · taking deliveries" : "Offline"}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={online}
        aria-label="Online"
        aria-describedby={carrying ? "rider-switch-locked" : undefined}
        disabled={busy || carrying}
        onClick={() => onToggle(!online)}
        className={`flex shrink-0 items-center gap-2 rounded-full py-1.5 pr-1.5 pl-3 text-sm font-bold outline-none focus-visible:ring-2 focus-visible:ring-sun disabled:cursor-not-allowed ${
          online ? "bg-leaf" : "bg-muted"
        }`}
      >
        {online ? "Online" : "Offline"}
        <span
          aria-hidden="true"
          className={`relative h-[34px] w-[57px] rounded-full ${online ? "bg-tomato" : "bg-sand"}`}
        >
          <span
            className={`absolute top-1/2 size-[27px] -translate-y-1/2 rounded-full bg-cream-light shadow transition-[left] ${
              online ? "left-[26px]" : "left-1"
            }`}
          />
        </span>
      </button>
      {carrying && (
        <span id="rider-switch-locked" className="sr-only">
          Finish your delivery before going offline.
        </span>
      )}
    </header>
  );
};

export default RiderBar;
