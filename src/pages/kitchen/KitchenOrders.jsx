import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PageHeader from "../../components/PageHeader";
import EmptyState from "../../components/EmptyState";
import { buttonStyles } from "../../components/buttonStyles";
import Switch from "../../components/ui/Switch";
import Toast from "../../components/ui/Toast";
import useRequest from "../../hooks/useRequest";
import useOnlineStatus from "../../hooks/useOnlineStatus";
import { AlreadyReadyError, fetchOrders, markOrderReady } from "../../lib/api";
import { ApiError, OfflineError } from "../../lib/request";
import { formatDay, formatWaiting } from "../../lib/format";
import { inKitchen } from "../../lib/kitchen";
import wifiOffIcon from "../../assets/icons/wifi-off.svg";
import truckIcon from "../../assets/icons/truck.svg";
import bagIcon from "../../assets/icons/bag.svg";
import { playNewOrderChime, useSoundSetting } from "../orders/newOrderSound";

// Part 6 · Chef kitchen page (Figma 725:19141 and its states). One page
// for the chef: only orders the attendant has sent to the kitchen. Ready
// moves the order to Ready on the attendant's Live orders (and the Pickup
// queue for pickups).

// A card counts as NEW for this long after the attendant sends it.
const NEW_FOR_MS = 2 * 60 * 1000;
// "Sent to attendant" shows the most recent ones the chef finished.
const SENT_LIST_LENGTH = 8;

const readyEntry = (order) => [...order.history].reverse().find((entry) => entry.by === "chef");

const isToday = (isoTime, now) => new Date(isoTime).toDateString() === new Date(now).toDateString();

// "#ES-1051 was cancelled (Item sold out). Stop cooking it."
const cancelledMessage = (code, reason) =>
  `${code} was cancelled${reason ? ` (${reason})` : ""}. Stop cooking it.`;

const isDelivery = (order) => order.type === "delivery";

const readyLabel = (order) => (isDelivery(order) ? "Ready for dispatch" : "Ready for pickup");

const typeLabel = (order) =>
  `${isDelivery(order) ? "Delivery" : "Pickup"}${order.walkIn ? " · Walk-in" : ""}`;

const Tick = ({ size = 14 }) => (
  <svg viewBox="0 0 16 16" width={size} height={size} fill="none" aria-hidden="true">
    <path d="m3 8.5 3.2 3.2L13 4.5" stroke="#FFFBF3" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// ── Pieces ──────────────────────────────────────────────────────────────

const KitchenCard = ({ order, now, disabled, onReady }) => {
  const isNew = now - Date.parse(order.sentToKitchenAt) < NEW_FOR_MS;
  const waiting = formatWaiting(order.sentToKitchenAt, now);
  return (
    <article
      aria-label={`Order ${order.code}`}
      className={`flex flex-col gap-3 rounded-[18px] bg-cream-light p-4 ${
        isNew ? "border-2 border-tomato" : "border border-transparent"
      }`}
    >
      <div className="flex items-center gap-2">
        <h3 className="font-display text-[22px] font-extrabold">{order.code}</h3>
        {isNew && (
          <span className="rounded-full bg-tomato px-[7px] py-0.5 text-[10px] font-bold tracking-[0.06em] text-cream-light">
            NEW
          </span>
        )}
        <span className="ml-auto text-[13px] font-semibold whitespace-nowrap text-muted">
          <span className="sr-only">Sent </span>
          {waiting}
          {waiting !== "Just now" && <span className="sr-only"> ago</span>}
        </span>
      </div>

      <span className="flex w-fit items-center gap-1 rounded-full bg-cream px-2.5 py-1 text-xs font-bold">
        <img src={isDelivery(order) ? truckIcon : bagIcon} alt="" width="13" height="13" />
        {typeLabel(order)}
      </span>

      <ul className="flex flex-col gap-1.5">
        {order.items.map((item) => (
          <li key={item.id} className="text-[17px] leading-6">
            <span className="font-semibold">
              {item.qty}× {item.name}
            </span>
            {item.options && <span className="block text-sm text-muted">{item.options}</span>}
          </li>
        ))}
      </ul>

      {order.note && (
        <p className="w-fit rounded-[10px] bg-sun/30 px-2.5 py-1.5 text-[13px] font-bold">Note: {order.note}</p>
      )}

      <button
        type="button"
        onClick={() => onReady(order)}
        disabled={disabled}
        className={`${buttonStyles.ink} mt-auto min-h-14 w-full text-[17px] disabled:bg-[#e2d8c8] disabled:text-muted disabled:opacity-100`}
      >
        {readyLabel(order)}
      </button>
    </article>
  );
};

const CardSkeleton = () => (
  <div aria-hidden="true" className="flex h-[220px] flex-col gap-3 rounded-[18px] bg-cream-light p-4">
    <span className="h-5 w-28 rounded-full bg-sand/80" />
    <span className="h-4 w-16 rounded-full bg-sand/80" />
    <span className="h-4 w-4/5 rounded-full bg-sand/80" />
    <span className="h-4 w-3/5 rounded-full bg-sand/80" />
    <span className="mt-auto h-12 w-full rounded-full bg-sand/80" />
  </div>
);

const NothingToCook = () => (
  <div className="m-auto flex max-w-[360px] flex-col items-center gap-2 py-16 text-center">
    <span className="mb-2 grid size-16 place-items-center rounded-full bg-cream-light">
      <svg viewBox="0 0 24 24" width="30" height="30" fill="none" aria-hidden="true">
        <path d="m5 12.5 4.5 4.5L19 7.5" stroke="#2F7D4A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
    <p className="font-display text-xl font-extrabold">No orders to cook</p>
    <p className="text-sm leading-5 text-muted">
      New orders show up here, with a sound, as soon as the attendant sends them to the kitchen.
    </p>
  </div>
);

const SentRow = ({ order, now }) => {
  const waiting = formatWaiting(readyEntry(order).at, now);
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-cream-light px-4 py-3.5">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-leaf">
        <Tick />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-base font-extrabold">{order.code}</span>
        <span className="block text-xs text-muted">
          {isDelivery(order) ? "Delivery" : "Pickup"} · {waiting === "Just now" ? "just now" : `${waiting} ago`}
        </span>
      </span>
      <span className="rounded-full bg-leaf px-2.5 py-0.5 text-xs font-bold text-cream-light">Ready</span>
    </li>
  );
};

// ── Page ────────────────────────────────────────────────────────────────

const KitchenOrders = () => {
  const online = useOnlineStatus();
  const orders = useRequest(fetchOrders);
  const [soundOn, setSoundOn] = useSoundSetting();
  const [busyIds, setBusyIds] = useState(() => new Set());
  const [toast, setToast] = useState(null);
  const toastCount = useRef(0);
  const [now, setNow] = useState(() => Date.now());

  // "Just now" / "6 min" and the NEW tags tick over without a refetch.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const toCook = useMemo(
    () =>
      (orders.data ?? [])
        .filter(inKitchen)
        .sort((a, b) => Date.parse(a.sentToKitchenAt) - Date.parse(b.sentToKitchenAt)),
    [orders.data],
  );
  // Today's finished orders, leaving out any the attendant cancelled after.
  const sent = useMemo(
    () =>
      (orders.data ?? [])
        .filter((order) => {
          if (inKitchen(order) || order.status === "Cancelled") return false;
          const entry = readyEntry(order);
          return entry && isToday(entry.at, now);
        })
        .sort((a, b) => Date.parse(readyEntry(b).at) - Date.parse(readyEntry(a).at))
        .slice(0, SENT_LIST_LENGTH),
    [orders.data, now],
  );

  // When an order that was in To cook comes back Cancelled, tell the chef
  // to stop cooking it, so the card doesn't just vanish.
  const [shownData, setShownData] = useState(null);
  if (orders.data && orders.data !== shownData) {
    const cancelled = shownData
      ? orders.data.filter(
          (order) =>
            order.status === "Cancelled" &&
            shownData.some((before) => before.id === order.id && inKitchen(before)),
        )
      : [];
    if (cancelled.length === 1) {
      const [order] = cancelled;
      setToast({ id: `cancel-${order.id}`, message: cancelledMessage(order.code, order.cancelReason), tone: "error" });
    } else if (cancelled.length > 1) {
      const codes = cancelled.map((order) => order.code).join(", ");
      setToast({ id: `cancel-${codes}`, message: `${codes} were cancelled. Stop cooking them.`, tone: "error" });
    }
    setShownData(orders.data);
  }

  // Chime when the attendant sends a new order or cancels one being cooked
  // (never on the first load).
  const seen = useRef(null);
  useEffect(() => {
    if (!orders.data) return;
    const ids = new Set(toCook.map((order) => order.id));
    const arrived = seen.current && [...ids].some((id) => !seen.current.has(id));
    const cancelled =
      seen.current && orders.data.some((order) => order.status === "Cancelled" && seen.current.has(order.id));
    if ((arrived || cancelled) && soundOn) playNewOrderChime();
    seen.current = ids;
  }, [orders.data, toCook, soundOn]);

  const say = (message, tone = "success") => {
    toastCount.current += 1;
    setToast({ id: toastCount.current, message, tone });
  };
  const clearToast = useCallback(() => setToast(null), []);

  // One request per tap; each card is busy on its own until the screen has
  // the new data, so a quick second tap can't hit a card that's leaving.
  const ready = async (order) => {
    setBusyIds((ids) => new Set(ids).add(order.id));
    try {
      await markOrderReady(order.id);
      say(`${order.code} is ready. The attendant has been told.`);
    } catch (error) {
      say(
        error instanceof OfflineError
          ? "No internet. Nothing was changed; try again when you're back online."
          : error instanceof AlreadyReadyError
            ? error.cancelled
              ? cancelledMessage(order.code, error.cancelReason)
              : `${order.code} was already moved on by the attendant.`
            : error instanceof ApiError && error.status < 500
              ? error.message
              : "Something went wrong. Nothing was changed; try again.",
        "error",
      );
    } finally {
      await orders.refresh();
      setBusyIds((ids) => {
        const next = new Set(ids);
        next.delete(order.id);
        return next;
      });
    }
  };

  const paused = !online;
  const loading = !orders.data && orders.status === "loading";
  const day = formatDay(new Date(now).toISOString());

  if (!orders.data && (orders.status === "offline" || orders.status === "error")) {
    return (
      <div className="flex flex-col gap-8">
        <PageHeader title="Kitchen orders" subtitle={day} />
        <div className="grid place-items-center pt-16">
          <EmptyState
            icon={wifiOffIcon}
            title={orders.status === "offline" ? "No internet connection" : "Couldn't load orders"}
            action={
              <button type="button" onClick={orders.reload} className={buttonStyles.ink}>
                Try again
              </button>
            }
          >
            The kitchen needs the internet to see the orders sent to it. Check the Wi‑Fi and try
            again.
          </EmptyState>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100svh-40px)] min-h-[560px] flex-col gap-4 xl:h-[calc(100svh-48px)] xl:gap-5">
      <PageHeader
        title="Kitchen orders"
        subtitle={`${day} · You only see orders the attendant has sent to the kitchen`}
        actions={
          <div className="flex items-center gap-2 rounded-full bg-sand/70 py-1.5 pr-1.5 pl-3.5">
            <span aria-hidden="true" className="text-[13px] font-bold">
              New-order sound {soundOn ? "on" : "off"}
            </span>
            <Switch checked={soundOn} onChange={setSoundOn} label="New-order sound" />
          </div>
        }
      />

      {paused && orders.data && (
        <p role="status" className="rounded-xl border border-tomato/40 bg-tomato/10 px-4 py-3 text-sm font-bold text-tomato">
          No internet. New orders won't show up until you're back online. Buttons are paused.
        </p>
      )}

      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_400px] xl:gap-6">
        <section
          aria-labelledby="to-cook-title"
          aria-busy={loading || undefined}
          className="relative flex min-h-0 flex-col gap-3 rounded-[24px] bg-sand/50 p-4"
        >
          <div className="flex items-center gap-2 px-1">
            <span aria-hidden="true" className="size-2.5 rounded-full bg-sun" />
            <h2 id="to-cook-title" className="font-display text-lg font-extrabold">
              To cook
            </h2>
            <span className="rounded-full bg-ink px-[9px] py-0.5 text-xs font-bold text-cream-light">
              {loading ? "–" : toCook.length}
              <span className="sr-only"> orders</span>
            </span>
          </div>
          <div className="relative -mx-1 flex min-h-0 flex-1 flex-col overflow-y-auto px-1 pb-1">
            {loading ? (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">
                {[0, 1, 2].map((i) => (
                  <CardSkeleton key={i} />
                ))}
              </div>
            ) : toCook.length === 0 ? (
              <NothingToCook />
            ) : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] items-start gap-3">
                {toCook.map((order) => (
                  <KitchenCard
                    key={order.id}
                    order={order}
                    now={now}
                    disabled={paused || busyIds.has(order.id)}
                    onReady={ready}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        <section
          aria-labelledby="sent-title"
          className="relative flex min-h-0 flex-col gap-3 rounded-[24px] bg-sand/50 p-4"
        >
          <div className="flex items-center gap-2 px-1">
            <span aria-hidden="true" className="size-2.5 rounded-full bg-leaf" />
            <h2 id="sent-title" className="font-display text-lg font-extrabold">
              Sent to attendant
            </h2>
            <span className="rounded-full bg-ink px-[9px] py-0.5 text-xs font-bold text-cream-light">
              {loading ? "–" : sent.length}
            </span>
          </div>
          <p className="px-1 text-xs text-muted">The attendant sees these as ready.</p>
          <ul className="relative -mx-1 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-1 pb-1">
            {!loading && sent.length === 0 && (
              <li className="px-1 py-4 text-sm text-muted">Nothing marked ready yet today.</li>
            )}
            {sent.map((order) => (
              <SentRow key={order.id} order={order} now={now} />
            ))}
          </ul>
        </section>
      </div>

      <Toast toast={toast} onDone={clearToast} />
    </div>
  );
};

export default KitchenOrders;
