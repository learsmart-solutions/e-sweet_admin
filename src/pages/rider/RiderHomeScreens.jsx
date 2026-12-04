import React from "react";
import { Link } from "../../lib/router";
import { formatClock } from "../../lib/format";
import { bigButton } from "./riderStyles";
import truckIcon from "../../assets/rider/truck.svg";
import powerIcon from "../../assets/rider/power.svg";
import clockIcon from "../../assets/rider/clock.svg";

const shortAddress = (address) => address.split(",")[0];

const whenText = (order) => {
  if (order.status === "Scheduled") return `for ${formatClock(order.scheduledFor)}`;
  if (order.status === "Ready for dispatch") return "ready at the kitchen";
  return "being cooked";
};

// Figma "Rider · Next deliveries" (455:14587): the delivery to do now (red,
// opens it) and the rest of the queue.
export const NextDeliveries = ({ current, next }) => (
  <main className="flex flex-1 flex-col gap-3 p-4">
    {current && (
      <>
        <h2 className="text-xs font-bold tracking-[0.06em] text-muted uppercase">Now</h2>
        <Link
          to={`/driver/${current.id}`}
          className="flex items-center gap-3 rounded-[18px] bg-tomato p-4 text-cream-light outline-none focus-visible:ring-4 focus-visible:ring-ink/30"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate font-display text-xl font-extrabold">
              {current.code} · {current.customer.name}
            </span>
            <span className="truncate text-sm font-semibold">
              {shortAddress(current.address)}
            </span>
          </span>
          <span className="shrink-0 text-[15px] font-bold">Open →</span>
        </Link>
      </>
    )}
    <h2 className="text-xs font-bold tracking-[0.06em] text-muted uppercase">
      Next deliveries · {next.length}
    </h2>
    <ul className="flex flex-col gap-3">
      {next.map((order) => (
        <li key={order.id} className="flex items-center gap-3 rounded-[18px] bg-cream-light p-4">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="truncate font-display text-lg font-extrabold">
              {order.code} · {order.customer.name}
            </p>
            <p className="truncate text-sm font-semibold text-muted">
              {shortAddress(order.address)} · {whenText(order)}
            </p>
          </div>
          <img src={clockIcon} alt="" width="22" height="22" />
        </li>
      ))}
    </ul>
  </main>
);

// Figma "Rider · Online · No deliveries" (455:14417).
export const NoDeliveries = ({ deliveredToday }) => (
  <main className="flex flex-1 flex-col items-center gap-4 px-6 pt-10 pb-6 text-center">
    <span className="grid size-[120px] place-items-center rounded-full bg-sand">
      <img src={truckIcon} alt="" width="56" height="56" />
    </span>
    <h1 className="font-display text-[26px] font-extrabold">No deliveries right now</h1>
    <p className="leading-[23px] text-muted">
      Stay online and wait at the kitchen. We’ll buzz your phone when an order is ready for you.
    </p>
    <dl className="mt-auto flex w-full rounded-[18px] bg-cream-light p-4 text-left">
      <div className="flex flex-1 flex-col-reverse gap-0.5">
        <dt className="text-[13px] text-muted">Delivered today</dt>
        <dd className="font-display text-[26px] font-extrabold">{deliveredToday}</dd>
      </div>
    </dl>
  </main>
);

// Figma "Rider · Offline" (455:14623). The page behind is ink.
export const OfflineScreen = ({ onGoOnline, busy, onSignOut }) => (
  <main className="flex flex-1 flex-col items-center gap-4 px-6 pt-[60px] pb-8 text-center text-cream-light">
    <span className="grid size-[120px] place-items-center rounded-full bg-muted">
      <img src={powerIcon} alt="" width="56" height="56" />
    </span>
    <h1 className="font-display text-[30px] font-extrabold">You’re offline</h1>
    <p className="leading-[23px]">
      You won’t get new deliveries and your location isn’t shared. Go online when you’re ready
      to ride.
    </p>
    <div className="mt-auto flex w-full flex-col gap-3">
      <button
        type="button"
        onClick={onGoOnline}
        disabled={busy}
        className={`${bigButton} bg-sun text-ink`}
      >
        {busy ? "Going online…" : "Go online"}
      </button>
      <button
        type="button"
        onClick={onSignOut}
        className="py-2 text-sm font-bold text-cream-light/80 underline"
      >
        Sign out
      </button>
    </div>
  </main>
);
