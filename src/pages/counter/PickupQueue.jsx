import React, { useState } from "react";
import PageHeader from "../../components/PageHeader";
import { buttonStyles } from "../../components/buttonStyles";
import { Link } from "../../lib/router";
import { formatWaiting } from "../../lib/format";
import clockIcon from "../../assets/icons/clock.svg";
import {
  collectLine,
  customerName,
  itemsLine,
  minutesLeft,
  queueNumber,
  readyAt,
} from "./counterRules";

// Figma "Admin · Pickup counter · Pickup queue" (699:18621). Walk-in
// tickets and online pickup orders together: hand over at the window,
// then Mark collected. The dark card previews the customer screen.

const ChannelBadge = ({ order }) =>
  order.walkIn ? (
    <span className="rounded-full bg-sun px-2 py-0.5 text-[11px] font-bold">Walk-in</span>
  ) : (
    <span className="rounded-full bg-sky px-2 py-0.5 text-[11px] font-bold">Online</span>
  );

const ReadyCard = ({ order, now, busy, disabled, onCollected }) => {
  const pay = collectLine(order);
  return (
    <article
      aria-label={`Number ${queueNumber(order)}, ${customerName(order)}`}
      className="flex flex-col gap-3 rounded-[18px] border-2 border-leaf bg-cream-light p-4"
    >
      <div className="flex items-start gap-3">
        <p className="font-display text-[34px] leading-none font-extrabold text-leaf">
          {queueNumber(order)}
        </p>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{customerName(order)}</p>
          <ChannelBadge order={order} />
        </div>
        <p className="flex shrink-0 items-center gap-1 text-xs font-bold text-tomato">
          <img src={clockIcon} alt="" width="13" height="13" />
          {formatWaiting(readyAt(order), now) === "Just now"
            ? "Just now"
            : `Waiting ${formatWaiting(readyAt(order), now)}`}
        </p>
      </div>
      <p className="text-[13px] leading-5">{itemsLine(order)}</p>
      <p
        className={`rounded-xl px-3 py-2 text-xs font-bold ${
          pay.due ? "bg-sun/50" : "bg-cream"
        }`}
      >
        {pay.text}
      </p>
      <button
        type="button"
        onClick={() => onCollected(order)}
        disabled={disabled || busy}
        className={`${buttonStyles.ink} w-full`}
      >
        {busy ? "Saving…" : "Mark collected ✓"}
      </button>
    </article>
  );
};

const PickupQueue = ({ orders, now, loading, paused, busyIds, onCollected }) => {
  const [query, setQuery] = useState("");

  const pickups = orders.filter((order) => order.type === "pickup");
  const q = query.trim().toLowerCase().replace(/^#/, "");
  const matches = (order) =>
    !q ||
    queueNumber(order).includes(q) ||
    order.id.toLowerCase().includes(q) ||
    order.customer.name.toLowerCase().includes(q);

  const ready = pickups
    .filter((order) => order.status === "Ready for pickup")
    .sort((a, b) => Date.parse(readyAt(a)) - Date.parse(readyAt(b)));
  const preparing = pickups
    .filter((order) => order.status === "Pending" && order.sentToKitchenAt)
    .sort((a, b) => Date.parse(a.sentToKitchenAt) - Date.parse(b.sentToKitchenAt));

  const readyShown = ready.filter(matches);
  const preparingShown = preparing.filter(matches);

  return (
    <div className="flex flex-col gap-4 xl:gap-5">
      <PageHeader
        title="Pickup queue"
        subtitle="Hand over at the window. Walk-in tickets and online pickup orders together."
        search={{
          value: query,
          onChange: setQuery,
          placeholder: "Type the number or code to find it",
          label: "Find a pickup order",
        }}
        actions={
          <Link to="/counter" className={`${buttonStyles.ink} px-5 py-3 text-sm`}>
            + New walk-in order
          </Link>
        }
      />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section
          aria-labelledby="ready-title"
          aria-busy={loading || undefined}
          className="flex flex-col gap-3 rounded-[20px] bg-leaf/10 p-3.5"
        >
          <div className="flex items-center gap-2 px-1">
            <span aria-hidden="true" className="size-2.5 rounded-full bg-leaf" />
            <h2 id="ready-title" className="flex-1 font-display text-base font-extrabold">
              Ready to collect
            </h2>
            <span className="rounded-full bg-leaf px-[9px] py-0.5 text-xs font-bold text-cream-light">
              {loading ? "–" : ready.length}
            </span>
          </div>
          {loading ? (
            <p className="px-1 py-6 text-sm text-muted">Loading…</p>
          ) : readyShown.length === 0 ? (
            <p className="px-1 py-6 text-center text-sm text-muted">
              {q ? `Nothing ready matches “${query}”.` : "Nothing waiting at the window."}
            </p>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3">
              {readyShown.map((order) => (
                <ReadyCard
                  key={order.id}
                  order={order}
                  now={now}
                  busy={busyIds.has(order.id)}
                  disabled={paused}
                  onCollected={onCollected}
                />
              ))}
            </div>
          )}
        </section>

        <div className="flex flex-col gap-3">
          <section aria-labelledby="preparing-title" className="flex flex-col gap-2 rounded-[20px] bg-sand/60 p-3.5">
            <div className="flex items-center gap-2 px-1">
              <span aria-hidden="true" className="size-2.5 rounded-full bg-sun" />
              <h2 id="preparing-title" className="flex-1 font-display text-base font-extrabold">
                Being prepared
              </h2>
              <span className="rounded-full bg-ink px-[9px] py-0.5 text-xs font-bold text-cream-light">
                {loading ? "–" : preparing.length}
              </span>
            </div>
            {!loading && preparingShown.length === 0 && (
              <p className="px-1 py-3 text-sm text-muted">Nothing in the kitchen.</p>
            )}
            {preparingShown.map((order) => (
              <div key={order.id} className="flex items-center gap-3 rounded-[14px] bg-cream-light px-3.5 py-3">
                <span className="font-display text-xl font-extrabold">{queueNumber(order)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-bold">{customerName(order)}</span>
                  <span className="block text-[11px] text-muted">
                    {order.walkIn ? "Walk-in" : "Online pickup"}
                  </span>
                </span>
                <span className="text-xs font-semibold text-muted">~{minutesLeft(order, now)} min</span>
              </div>
            ))}
          </section>

          <section
            aria-label="Customer screen at the window (preview)"
            className="flex flex-col gap-2.5 rounded-[20px] bg-ink p-4 text-cream-light"
          >
            <p className="text-xs font-bold text-sun">Customer screen at the window</p>
            <p className="text-[11px] font-bold tracking-[0.08em] text-cream-light/80">NOW SERVING</p>
            <div className="flex flex-wrap gap-2">
              {ready.length === 0 && <span className="text-sm text-cream-light/60">—</span>}
              {ready.map((order) => (
                <span key={order.id} className="rounded-lg bg-leaf px-3 py-1.5 font-display text-xl font-extrabold">
                  {queueNumber(order)}
                </span>
              ))}
            </div>
            <p className="text-[11px] font-bold tracking-[0.08em] text-cream-light/80">PREPARING</p>
            <div className="flex flex-wrap gap-2">
              {preparing.length === 0 && <span className="text-sm text-cream-light/60">—</span>}
              {preparing.map((order) => (
                <span key={order.id} className="rounded-lg bg-card px-3 py-1.5 font-display text-base font-extrabold">
                  {queueNumber(order)}
                </span>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default PickupQueue;
