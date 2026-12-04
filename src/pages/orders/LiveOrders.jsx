import React, { useCallback, useEffect, useRef, useState } from "react";
import PageHeader from "../../components/PageHeader";
import EmptyState from "../../components/EmptyState";
import { buttonStyles } from "../../components/buttonStyles";
import OrderCard from "../../components/ui/OrderCard";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import Switch from "../../components/ui/Switch";
import Toast from "../../components/ui/Toast";
import SidePanel from "../../components/ui/SidePanel";
import useRequest from "../../hooks/useRequest";
import useMediaQuery from "../../hooks/useMediaQuery";
import useOnlineStatus from "../../hooks/useOnlineStatus";
import {
  assignRider,
  cancelOrder,
  fetchOrders,
  fetchRiders,
  markOrderSeen,
  sendToKitchen,
  updateOrderStatus,
} from "../../lib/api";
import { OfflineError } from "../../lib/request";
import { ROLES } from "../../lib/session";
import { formatClock, formatDay, formatNaira } from "../../lib/format";
import listIcon from "../../assets/icons/list.svg";
import searchIcon from "../../assets/icons/search.svg";
import closeIcon from "../../assets/icons/close.svg";
import navigationIcon from "../../assets/icons/navigation.svg";
import volumeIcon from "../../assets/icons/volume.svg";
import wifiOffIcon from "../../assets/icons/wifi-off.svg";
import refreshIcon from "../../assets/icons/refresh.svg";
import AssignRiderDialog from "./AssignRiderDialog";
import DispatchPanel from "./DispatchPanel";
import KitchenWaiting from "./KitchenWaiting";
import OrderDetailPanel from "./OrderDetailPanel";
import { playNewOrderChime, useSoundSetting } from "./newOrderSound";
import {
  CANCEL_REASONS,
  COLUMNS,
  FILTERS,
  cardState,
  matchesSearch,
  nextStep,
  chefReadyMessage,
  inKitchen,
  ridersWithJobs,
  stepDoneMessage,
  timeLabelFor,
} from "./boardRules";

// Orders → Live orders. Figma "Admin · Live orders" (445:10626) and its
// states: order detail, cancel, marked ready, loading, offline, empty and
// the 1024 × 768 tablet layout.

// Same breakpoint as AdminShell: full sidebar and Dispatch panel from 1280px.
const WIDE_QUERY = "(min-width: 1280px)";

const chipClass = (selected) =>
  `inline-flex min-h-12 items-center gap-1.5 rounded-full px-4 text-[15px] font-bold whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-tomato focus-visible:ring-offset-2 xl:min-h-9 xl:px-3.5 xl:text-[13px] ${
    selected ? "bg-ink text-cream-light" : "border border-ink/15 bg-cream-light hover:bg-white"
  }`;

const roundButton =
  "grid size-12 shrink-0 place-items-center rounded-full border border-ink/20 bg-cream-light outline-none hover:bg-white focus-visible:ring-2 focus-visible:ring-tomato disabled:cursor-not-allowed disabled:opacity-50";

// What the cancel dialog tells staff: who hears about it, and what to
// refund. Walk-ins may have no phone, and money paid at the counter goes
// back at the counter.
const cancelText = (order) => {
  const told = order.customer.phone
    ? `${order.customer.name} will get a WhatsApp message that the order was cancelled.`
    : `${order.customer.name} has no phone number, so tell them at the window.`;
  const refund =
    order.payment === "Paid online"
      ? ` A refund of ${formatNaira(order.total)} is needed because it was paid online.`
      : order.payment === "Paid at counter"
        ? ` Give back ${formatNaira(order.total)} at the counter${
            { cash: " in cash", transfer: " by transfer", pos: " as a refund on the POS" }[order.paymentMethod] ?? ""
          }.`
        : "";
  return told + refund;
};

// ── Pieces ──────────────────────────────────────────────────────────────

const OfflineBar = ({ lastUpdated, onRetry }) => (
  <div role="status" className="flex items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-cream-light">
    <img src={wifiOffIcon} alt="" width="18" height="18" className="shrink-0" />
    <div className="min-w-0 flex-1">
      <p className="text-sm font-bold">Kitchen is offline — orders may be out of date</p>
      <p className="text-xs text-cream-light/80">
        {lastUpdated && `Last updated ${formatClock(new Date(lastUpdated).toISOString())}. `}New orders will appear
        when the internet is back. Buttons are paused.
      </p>
    </div>
    <button
      type="button"
      onClick={onRetry}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-cream-light px-3.5 text-[13px] font-bold text-ink outline-none hover:bg-white focus-visible:ring-2 focus-visible:ring-sun"
    >
      <img src={refreshIcon} alt="" width="14" height="14" />
      Retry
    </button>
  </div>
);

const CardSkeleton = () => (
  <div aria-hidden="true" className="flex flex-col gap-2.5 rounded-[18px] bg-cream-light p-3.5">
    <span className="h-3.5 w-20 rounded-full bg-sand/80" />
    <span className="h-3.5 w-14 rounded-full bg-sand/80" />
    <span className="h-3 w-4/5 rounded-full bg-sand/80" />
    <span className="h-3 w-3/5 rounded-full bg-sand/80" />
    <span className="mt-1 h-10 w-full rounded-full bg-sand/80" />
  </div>
);

const Column = ({ column, count, loading, dimmed, empty, children }) => (
  <section
    aria-labelledby={`column-${column.id}`}
    aria-busy={loading || undefined}
    className="relative flex min-h-0 min-w-0 snap-start flex-col gap-2.5 rounded-[20px] bg-sand/50 p-2.5"
  >
    <div className="flex items-center gap-2 px-1.5 py-1">
      <span aria-hidden="true" className={`size-2.5 rounded-full ${column.dot}`} />
      <h2
        id={`column-${column.id}`}
        className={`flex-1 font-display text-base font-extrabold ${dimmed ? "text-ink/60" : ""}`}
      >
        {column.title}
      </h2>
      <span
        className={`rounded-full px-[9px] py-0.5 text-xs font-bold text-cream-light ${
          dimmed ? "bg-ink/50" : "bg-ink"
        }`}
      >
        {loading ? "–" : count}
        <span className="sr-only"> orders</span>
      </span>
    </div>
    {/* `relative` keeps the cards' screen-reader-only text inside the
        scroll area; without it, it stretches the whole page. */}
    <div className="relative -mx-1 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-1 pb-1 [&>*]:shrink-0">
      {loading
        ? [0, 1, 2].map((i) => <CardSkeleton key={i} />)
        : count === 0
          ? (empty ?? <p className="py-2 text-center text-[13px] text-muted">Nothing here yet</p>)
          : children}
    </div>
  </section>
);

const NoOrdersToday = () => (
  <div className="flex flex-col items-center gap-2 rounded-[18px] border-2 border-dashed border-sand bg-cream-light px-5 py-6 text-center">
    <span className="mb-1 grid size-16 place-items-center rounded-full bg-sand">
      <img src={listIcon} alt="" width="28" height="28" className="size-7" />
    </span>
    <p className="font-display text-base font-extrabold">No orders yet today</p>
    <p className="text-[13px] leading-5 text-muted">
      New orders land here with a sound. Keep this screen open on the counter.
    </p>
  </div>
);

// ── Page ────────────────────────────────────────────────────────────────

const LiveOrders = ({ session }) => {
  const wide = useMediaQuery(WIDE_QUERY);
  const online = useOnlineStatus();
  const orders = useRequest(fetchOrders);
  const riders = useRequest(fetchRiders);

  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const headerRef = useRef(null);

  // Tablet: tapping the search button opens the box ready to type in.
  useEffect(() => {
    if (searchOpen) headerRef.current?.querySelector("input")?.focus();
  }, [searchOpen]);
  const [openId, setOpenId] = useState(null);
  const [cancelId, setCancelId] = useState(null);
  const [assignId, setAssignId] = useState(null);
  const [reason, setReason] = useState(CANCEL_REASONS[0]);
  // Orders with a save in flight. A set, so one card finishing doesn't
  // re-enable another that is still saving.
  const [busyIds, setBusyIds] = useState(() => new Set());
  const isBusy = (id) => Boolean(id) && busyIds.has(id);
  const [toast, setToast] = useState(null);
  // Each toast gets a new id so the same message twice still restarts it.
  const toastCount = useRef(0);
  const [soundOn, setSoundOn] = useSoundSetting();
  const [now, setNow] = useState(() => Date.now());
  const [lastUpdated, setLastUpdated] = useState(null);

  // Waiting times on the cards tick over without a refetch.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const allOrders = orders.data ?? [];
  const onBoard = allOrders.filter((order) => order.status !== "Cancelled");
  const loading = orders.status === "loading" && !orders.data;

  // Remember when the board last had fresh data, for the offline bar, and
  // say so when the chef has marked an order ready since the last copy
  // (Figma "Success — Mark ready").
  const [loadedData, setLoadedData] = useState(null);
  if (orders.data && orders.data !== loadedData) {
    const readied = loadedData
      ? orders.data.find((order) => {
          const before = loadedData.find((entry) => entry.id === order.id);
          return before && inKitchen(before) && order.status.startsWith("Ready");
        })
      : null;
    if (readied) {
      setToast({ id: `chef-${readied.id}`, message: chefReadyMessage(readied), tone: "success" });
    }
    setLoadedData(orders.data);
    setLastUpdated(now);
  }

  // Chime when an order we haven't seen lands (never on the first load).
  const seenIds = useRef(null);
  useEffect(() => {
    if (!orders.data) return;
    const ids = new Set(orders.data.map((order) => order.id));
    const arrived = seenIds.current && [...ids].some((id) => !seenIds.current.has(id));
    if (arrived && soundOn) playNewOrderChime();
    seenIds.current = ids;
  }, [orders.data, soundOn]);

  const riderList = ridersWithJobs(riders.data ?? [], allOrders);
  const findOrder = (id) => allOrders.find((order) => order.id === id) ?? null;
  const openOrder = findOrder(openId);
  const cancelling = findOrder(cancelId);
  const assigning = findOrder(assignId);

  const filterTest = FILTERS.find((f) => f.id === filter)?.test ?? (() => true);
  const visible = onBoard.filter((order) => filterTest(order) && matchesSearch(order, query));

  const paused = !online;
  const clearToast = useCallback(() => setToast(null), []);
  const say = (message, tone = "success") => {
    toastCount.current += 1;
    setToast({ id: toastCount.current, message, tone });
  };

  // Every change goes through here so a dropped connection shows one clear
  // message instead of a stuck button.
  const run = async (id, work) => {
    setBusyIds((ids) => new Set(ids).add(id));
    try {
      await work();
      return true;
    } catch (error) {
      say(
        error instanceof OfflineError
          ? "No internet. Nothing was changed; try again when you're back online."
          : "Something went wrong. Nothing was changed; try again.",
        "error",
      );
      return false;
    } finally {
      setBusyIds((ids) => {
        const next = new Set(ids);
        next.delete(id);
        return next;
      });
    }
  };

  // `step` comes from nextStep(): send to the kitchen, or move to a status.
  const moveOn = async (order, step) => {
    const work = step.kitchen
      ? () => sendToKitchen(order.id)
      : () => updateOrderStatus(order.id, step.status);
    if (await run(order.id, work)) {
      say(stepDoneMessage(order, step.kitchen ? "kitchen" : step.status));
    }
  };

  const open = (order) => {
    setOpenId(order.id);
    if (order.isNew) markOrderSeen(order.id).catch(() => {});
  };

  // Only assigns: the order stays "Ready for dispatch" until the rider taps
  // "Picked up" in the rider app, which moves it to "On the way". One
  // request, so it can't half-finish.
  const pickRider = async (rider) => {
    const order = assigning;
    const done = await run(order.id, () => assignRider(order.id, rider.id));
    if (done) {
      setAssignId(null);
      say(`${rider.name} will take ${order.code}`);
    }
  };

  const confirmCancel = async () => {
    const order = cancelling;
    if (await run(order.id, () => cancelOrder(order.id, reason))) {
      setCancelId(null);
      setOpenId(null);
      say(`${order.code} cancelled · customer notified`, "info");
    }
  };

  const startCancel = (order) => {
    setReason(CANCEL_REASONS[0]);
    setCancelId(order.id);
  };

  // Nothing loaded and no internet (or the request failed).
  if (!orders.data && (orders.status === "offline" || orders.status === "error")) {
    return (
      <div className="flex flex-col gap-8">
        <PageHeader title="Live orders" subtitle={formatDay(new Date(now).toISOString())} />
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
            {orders.status === "offline"
              ? "We couldn't load today's orders. Check the Wi‑Fi and try again."
              : "Something went wrong loading today's orders."}
          </EmptyState>
        </div>
      </div>
    );
  }

  const search = {
    value: query,
    onChange: setQuery,
    placeholder: "Search order code or name",
    label: "Search orders",
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery("");
  };

  // Laptop shows the date; the counter tablet shows who's signed in
  // (Figma tablet frame: "Counter tablet · Sade (Staff)").
  const subtitle = loading
    ? "Loading today's orders…"
    : wide
      ? `${formatDay(new Date(now).toISOString())} · Kitchen open until 21:00`
      : `Counter tablet · ${session.name} (${ROLES[session.role]?.label ?? "Staff"})`;

  return (
    // Page fills the screen (minus the shell's padding: 20px on tablet,
    // 24px on laptop) so each column scrolls on its own.
    <div className="flex h-[calc(100svh-40px)] min-h-[560px] flex-col gap-4 xl:h-[calc(100svh-48px)] xl:gap-[18px]">
      <div ref={headerRef}>
        <PageHeader
          title="Live orders"
          subtitle={subtitle}
          search={wide || searchOpen ? search : null}
          actions={
            !wide && (
              <div className="flex gap-2">
                {searchOpen ? (
                  <button
                    type="button"
                    onClick={closeSearch}
                    aria-label="Close search"
                    className={roundButton}
                  >
                    <img src={closeIcon} alt="" width="20" height="20" className="size-5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSearchOpen(true)}
                    aria-label="Search orders"
                    className={roundButton}
                  >
                    <img src={searchIcon} alt="" width="20" height="20" className="size-5" />
                  </button>
                )}
                {/* Figma: dispatch opens from this button as a full-screen
                    map (Part 2). Until that's built it opens the same
                    riders and map as the laptop's Dispatch panel. */}
                <button
                  type="button"
                  onClick={() => setDispatchOpen(true)}
                  aria-label="Drivers and dispatch"
                  className={roundButton}
                >
                  <img src={navigationIcon} alt="" width="20" height="20" className="size-5" />
                </button>
              </div>
            )
          }
        />
      </div>

      {paused && orders.data && <OfflineBar lastUpdated={lastUpdated} onRetry={orders.reload} />}

      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Show orders" className="flex flex-wrap gap-2">
          {FILTERS.map(({ id, label, test }) => {
            const selected = filter === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={selected}
                onClick={() => setFilter(id)}
                className={chipClass(selected)}
              >
                {label}
                <span className={`text-xs ${selected ? "text-sun" : "text-muted"}`}>
                  {loading ? "–" : onBoard.filter(test).length}
                </span>
              </button>
            );
          })}
        </div>

        <div className="ml-auto flex items-center gap-2 rounded-full bg-cream-light py-1.5 pr-1.5 pl-3">
          <img src={volumeIcon} alt="" width="16" height="16" />
          <span aria-hidden="true" className="text-[13px] font-semibold">
            New-order sound
          </span>
          <Switch checked={soundOn} onChange={setSoundOn} label="New-order sound" />
        </div>
      </div>

      {/* Laptop: three 288px columns + Dispatch. Tablet landscape: three
          equal columns. Tablet portrait (under 1024px): columns keep a
          readable width and the board swipes sideways, column by column. */}
      <div
        className={`grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-4 ${
          wide
            ? "grid-cols-[repeat(3,minmax(0,288px))_minmax(220px,1fr)]"
            : "auto-cols-[minmax(288px,1fr)] grid-flow-col snap-x snap-mandatory overflow-x-auto overscroll-x-contain scroll-px-1 lg:auto-cols-auto lg:grid-flow-row lg:grid-cols-3 lg:overflow-x-visible"
        }`}
      >
        {COLUMNS.map((column) => {
          const inColumn = visible.filter((order) => column.statuses.includes(order.status));
          return (
            <Column
              key={column.id}
              column={column}
              count={inColumn.length}
              loading={loading}
              dimmed={paused}
              empty={column.id === "pending" && onBoard.length === 0 ? <NoOrdersToday /> : null}
            >
              {inColumn.map((order) => {
                const step = nextStep(order);
                const rider = riderList.find((r) => r.id === order.riderId);
                return (
                  <OrderCard
                    key={order.id}
                    order={order}
                    now={now}
                    state={cardState(order)}
                    timeLabel={timeLabelFor(order)}
                    disabled={paused || isBusy(order.id)}
                    actionLabel={step?.label}
                    onAction={step ? () => moveOn(order, step) : undefined}
                    onAssignRider={
                      order.status === "Ready for dispatch" && !order.riderId
                        ? () => setAssignId(order.id)
                        : undefined
                    }
                    onOpen={() => open(order)}
                  >
                    {inKitchen(order) && <KitchenWaiting />}
                    {order.status === "Ready for dispatch" && rider && (
                      <p className="flex items-center justify-center gap-2 rounded-full bg-sky/40 py-2.5 text-sm font-bold">
                        <span aria-hidden="true" className="grid size-6 place-items-center rounded-full bg-ink font-display text-xs font-extrabold text-cream-light">
                          {rider.name.charAt(0)}
                        </span>
                        Waiting for {rider.name} to pick up
                      </p>
                    )}
                    {order.status === "On the way" && rider && (
                      <p className="flex items-center justify-center gap-2 rounded-full bg-cream py-2.5 text-sm font-bold">
                        <span aria-hidden="true" className="grid size-6 place-items-center rounded-full bg-ink font-display text-xs font-extrabold text-cream-light">
                          {rider.name.charAt(0)}
                        </span>
                        {rider.name} is on the way
                      </p>
                    )}
                  </OrderCard>
                );
              })}
            </Column>
          );
        })}

        {wide && (
          <DispatchPanel
            riders={riderList}
            loading={riders.status === "loading" && !riders.data}
            dimmed={paused}
            now={now}
          />
        )}
      </div>

      {/* Tablet: the same riders and map, opened from the arrow button. */}
      <SidePanel
        open={dispatchOpen && !wide}
        onClose={() => setDispatchOpen(false)}
        title="Dispatch"
        subtitle="Drivers and where they are"
        width={420}
      >
        <DispatchPanel
          embedded
          riders={riderList}
          loading={riders.status === "loading" && !riders.data}
          dimmed={paused}
          now={now}
        />
      </SidePanel>

      <OrderDetailPanel
        order={openOrder}
        rider={riderList.find((r) => r.id === openOrder?.riderId)}
        disabled={paused || isBusy(openOrder?.id)}
        onClose={() => setOpenId(null)}
        onStep={moveOn}
        onCancel={startCancel}
      />

      <ConfirmDialog
        open={Boolean(cancelling)}
        title={`Cancel order ${cancelling?.code}?`}
        confirmLabel="Cancel order"
        cancelLabel="Keep order"
        note="Can't be undone."
        busy={isBusy(cancelling?.id)}
        onConfirm={confirmCancel}
        onCancel={() => setCancelId(null)}
        extra={
          <fieldset>
            <legend className="mb-2 text-[13px] font-bold">Reason (sent to customer)</legend>
            <div className="flex flex-wrap gap-2">
              {CANCEL_REASONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={reason === option}
                  onClick={() => setReason(option)}
                  className={`rounded-full px-3 py-[7px] text-xs font-bold outline-none focus-visible:ring-2 focus-visible:ring-tomato ${
                    reason === option ? "bg-ink text-cream-light" : "border border-ink/20 bg-cream-light"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </fieldset>
        }
      >
        {cancelling && cancelText(cancelling)}
      </ConfirmDialog>

      <AssignRiderDialog
        order={assigning}
        riders={riderList}
        busy={isBusy(assigning?.id)}
        onPick={pickRider}
        onClose={() => setAssignId(null)}
      />

      <Toast toast={toast} onDone={clearToast} />
    </div>
  );
};

export default LiveOrders;
