import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PageHeader from "../../components/PageHeader";
import EmptyState from "../../components/EmptyState";
import { buttonStyles } from "../../components/buttonStyles";
import CounterDishTile from "../../components/ui/CounterDishTile";
import Toast from "../../components/ui/Toast";
import useRequest from "../../hooks/useRequest";
import useMediaQuery from "../../hooks/useMediaQuery";
import useOnlineStatus from "../../hooks/useOnlineStatus";
import {
  CUSTOM_PLATE_IMAGE,
  PACK_PRICE,
  NotEnoughCashError,
  OrderGoneError,
  PaymentUnclearError,
  TotalChangedError,
  ValidationError,
  cancelCounterOrder,
  createWalkInOrder,
  fetchMenu,
  fetchOrders,
  nextTicketNumber,
  takesExtraPortions,
  updateOrderStatus,
} from "../../lib/api";
import { customPlateDish } from "../../lib/customPlate";
import { ApiError, OfflineError } from "../../lib/request";
import { Link } from "../../lib/router";
import bagIcon from "../../assets/icons/bag.svg";
import wifiOffIcon from "../../assets/icons/wifi-off.svg";
import PlateDialog from "./PlateDialog";
import PaymentDialog from "./PaymentDialog";
import OrderSentDialog from "./OrderSentDialog";
import PickupQueue from "./PickupQueue";
import TicketPanel from "./TicketPanel";
import {
  KITCHEN_MINUTES,
  countInTicket,
  emptyPlate,
  hasChoices,
  newKey,
  queueNumber,
  ticketItems,
  ticketTotals,
} from "./counterRules";

// Pickup counter (Figma Part 5): walk-in orders taken at the container
// window. /counter is the till, /counter/queue the pickup queue.

const WIDE_QUERY = "(min-width: 1280px)";

const chipClass = (selected) =>
  `inline-flex min-h-11 items-center rounded-full px-4 text-sm font-bold whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-tomato focus-visible:ring-offset-2 xl:min-h-10 ${
    selected ? "bg-ink text-cream-light" : "border border-ink/15 bg-cream-light hover:bg-white"
  }`;

// The ticket being built survives a trip to the queue or Live orders and
// back; it's only cleared by Clear or after it's sent.
const emptyDraft = () => ({ customer: { name: "", phone: "" }, lines: [], method: "cash" });
let savedDraft = emptyDraft();

const PickupCounter = ({ route }) => {
  const onQueue = route === "/counter/queue";
  const wide = useMediaQuery(WIDE_QUERY);
  const online = useOnlineStatus();
  const menu = useRequest(fetchMenu);
  const orders = useRequest(fetchOrders);

  const [draft, setDraft] = useState(() => savedDraft);
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [plateEdit, setPlateEdit] = useState(null); // { dishId, startAt, existing }
  const [paying, setPaying] = useState(false);
  // The order the server made for this ticket while it waits for its
  // payment ({ code, total, raw }), after a changed total or a failed try.
  // The next try charges it; closing the payment dialog cancels it.
  const [pending, setPending] = useState(null);
  const [totalNote, setTotalNote] = useState(null);
  const [sent, setSent] = useState(null); // { order, printReceipt }
  const [busy, setBusy] = useState(false);
  const [busyIds, setBusyIds] = useState(() => new Set());
  const [toast, setToast] = useState(null);
  const toastCount = useRef(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    savedDraft = draft;
  }, [draft]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const say = (message, tone = "success") => {
    toastCount.current += 1;
    setToast({ id: toastCount.current, message, tone });
  };
  const clearToast = useCallback(() => setToast(null), []);

  // Each Rice & Pasta dish carries the list it can take an extra portion
  // from: every dish in that category, at its extra portion price (Menu),
  // or its own price when none is set.
  const dishes = useMemo(() => {
    const shown = (menu.data ?? []).filter((dish) => dish.stock !== "hidden");
    const extraPortions = shown
      .filter((dish) => takesExtraPortions(dish.category))
      .map(({ id, name, price, extraPortionPrice, stock }) => ({
        id,
        name,
        price: extraPortionPrice ?? price,
        stock,
      }));
    const listed = shown.map((dish) =>
      takesExtraPortions(dish.category) ? { ...dish, extraPortions } : dish,
    );
    // "Build your own plate" leads the category its portions come from.
    const custom = customPlateDish(shown, CUSTOM_PLATE_IMAGE);
    if (!custom) return listed;
    const at = listed.findIndex((dish) => dish.category === custom.category);
    return [...listed.slice(0, at), custom, ...listed.slice(at)];
  }, [menu.data]);
  const dishById = useMemo(
    () => Object.fromEntries(dishes.map((dish) => [dish.id, dish])),
    [dishes],
  );
  const categories = useMemo(
    () => ["All", ...new Set(dishes.map((dish) => dish.category))],
    [dishes],
  );

  const { lines, customer, method } = draft;
  const totals = ticketTotals(lines, dishById, PACK_PRICE);
  const readyCount = (orders.data ?? []).filter(
    (order) => order.type === "pickup" && order.status === "Ready for pickup",
  ).length;
  const paused = !online;

  const setLines = (update) =>
    setDraft((current) => ({ ...current, lines: update(current.lines) }));

  // ── Ticket actions ──────────────────────────────────────────────────

  const addDish = (dish) => {
    if (hasChoices(dish)) {
      const existing = lines.filter((line) => line.dishId === dish.id && line.kind === "plate");
      setPlateEdit({ dishId: dish.id, startAt: existing.length, existing: false });
      return;
    }
    setLines((current) => {
      const line = current.find((l) => l.dishId === dish.id && l.kind === "qty");
      if (line) return current.map((l) => (l === line ? { ...l, qty: l.qty + 1 } : l));
      return [...current, { key: newKey(), dishId: dish.id, kind: "qty", qty: 1 }];
    });
  };

  const editPlate = (key) => {
    const line = lines.find((l) => l.key === key);
    const plates = lines.filter((l) => l.dishId === line.dishId && l.kind === "plate");
    setPlateEdit({ dishId: line.dishId, startAt: plates.indexOf(line), existing: true });
  };

  // The dialog hands back every plate of the dish; they replace the old
  // ones where the first of them sat on the ticket.
  const savePlates = (dishId, plates) => {
    setLines((current) => {
      const index = current.findIndex((l) => l.dishId === dishId && l.kind === "plate");
      const rest = current.filter((l) => !(l.dishId === dishId && l.kind === "plate"));
      const fresh = plates.map((plate) => ({
        key: plate.key ?? newKey(),
        dishId,
        kind: "plate",
        portionIds: plate.portionIds,
        proteinIds: plate.proteinIds,
        sideIds: plate.sideIds,
        extraIds: plate.extraIds,
        ownPack: plate.ownPack,
        note: plate.note,
      }));
      const at = index === -1 ? rest.length : index;
      return [...rest.slice(0, at), ...fresh, ...rest.slice(at)];
    });
    setPlateEdit(null);
  };

  const removeDish = (dishId) => {
    setLines((current) => current.filter((l) => l.dishId !== dishId));
    setPlateEdit(null);
  };

  const changeQty = (key, qty) =>
    setLines((current) =>
      qty <= 0 ? current.filter((l) => l.key !== key) : current.map((l) => (l.key === key ? { ...l, qty } : l)),
    );

  const clearTicket = () => setDraft(emptyDraft());

  // What staff are asked to charge: the server's total once it has priced
  // the order, else the till's.
  const amountDue = pending?.total ?? totals.total;

  const charge = async ({ method: paidWith, received, change, printReceipt }) => {
    setBusy(true);
    try {
      // Each plate's note goes with its line (ticketItems), so the kitchen
      // sees it under that plate.
      const order = await createWalkInOrder({
        customer,
        items: ticketItems(lines, dishById),
        packs: totals.packs,
        payment: { method: paidWith, received, change },
        expectedTotal: amountDue,
        pending,
      });
      // The ticket is paid: clear it now, not on "New order", so leaving
      // through "View in Live orders" (or the back button mid-send) can't
      // leave the same food on the till to be charged again.
      savedDraft = emptyDraft();
      setDraft(emptyDraft());
      setPending(null);
      setTotalNote(null);
      setPaying(false);
      setSent({ order, printReceipt });
    } catch (error) {
      // Still waiting for its payment: keep it, so the next try charges the
      // same order instead of making a second one.
      setPending(error.pendingOrder ?? null);
      if (error instanceof TotalChangedError) {
        setTotalNote(`${error.message} The server counts take-away packs per dish.`);
        return;
      }
      if (error instanceof PaymentUnclearError || error instanceof OrderGoneError) {
        setTotalNote(null);
        setPaying(false);
        say(error.message, "error");
        return;
      }
      say(
        error instanceof OfflineError
          ? "No internet. The order wasn't sent; try again when you're back online."
          : error instanceof NotEnoughCashError
            ? `${error.message}. The order wasn't sent.`
            : error instanceof ValidationError || (error instanceof ApiError && error.status < 500)
              ? `${error.message} The order wasn't sent.`
              : "Something went wrong. The order wasn't sent; try again.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  };

  // Closing the payment dialog gives up on an order that's still unpaid.
  const closePayment = () => {
    if (pending) cancelCounterOrder(pending.code);
    setPending(null);
    setTotalNote(null);
    setPaying(false);
  };

  const newOrder = () => setSent(null);

  // Each card is busy on its own (a set), so finishing one doesn't
  // re-enable another that is still saving.
  const markCollected = async (order) => {
    setBusyIds((ids) => new Set(ids).add(order.id));
    try {
      await updateOrderStatus(order.id, "Completed");
      say(`${queueNumber(order)} collected`);
    } catch (error) {
      say(
        error instanceof OfflineError
          ? "No internet. Nothing was changed; try again when you're back online."
          : error instanceof ApiError && error.status < 500
            ? error.message
            : "Something went wrong. Nothing was changed; try again.",
        "error",
      );
    } finally {
      setBusyIds((ids) => {
        const next = new Set(ids);
        next.delete(order.id);
        return next;
      });
    }
  };

  // ── Render ──────────────────────────────────────────────────────────

  if (onQueue) {
    // Nothing loaded: say so (with Retry), not "Nothing waiting".
    if (!orders.data && (orders.status === "offline" || orders.status === "error")) {
      return (
        <div className="flex flex-col gap-8">
          <PageHeader title="Pickup queue" subtitle="Hand over at the window" />
          <div className="grid place-items-center pt-16">
            <EmptyState
              icon={wifiOffIcon}
              title={orders.status === "offline" ? "No internet connection" : "Couldn't load the queue"}
              action={
                <button type="button" onClick={orders.reload} className={buttonStyles.ink}>
                  Try again
                </button>
              }
            >
              The queue needs the internet to show who's ready. Check the Wi‑Fi and try again.
            </EmptyState>
          </div>
        </div>
      );
    }
    return (
      <>
        <PickupQueue
          orders={orders.data ?? []}
          now={now}
          loading={orders.status === "loading" && !orders.data}
          paused={paused}
          busyIds={busyIds}
          onCollected={markCollected}
        />
        <Toast toast={toast} onDone={clearToast} />
      </>
    );
  }

  if (!menu.data && (menu.status === "offline" || menu.status === "error")) {
    return (
      <div className="flex flex-col gap-8">
        <PageHeader title="Pickup counter" subtitle="Walk-in orders at the window" />
        <div className="grid place-items-center pt-16">
          <EmptyState
            icon={wifiOffIcon}
            title={menu.status === "offline" ? "No internet connection" : "Couldn't load the menu"}
            action={
              <button type="button" onClick={menu.reload} className={buttonStyles.ink}>
                Try again
              </button>
            }
          >
            The till needs the menu to take orders. Check the Wi‑Fi and try again.
          </EmptyState>
        </div>
      </div>
    );
  }

  const q = query.trim().toLowerCase();
  const shown = dishes.filter(
    (dish) =>
      (category === "All" || dish.category === category) && (!q || `${dish.name} ${dish.tileName ?? ""}`.toLowerCase().includes(q)),
  );

  const editingDish = plateEdit && dishById[plateEdit.dishId];
  const editingPlates = editingDish
    ? (() => {
        const existing = lines
          .filter((l) => l.dishId === editingDish.id && l.kind === "plate")
          .map(({ key, portionIds, proteinIds, sideIds, extraIds, ownPack, note }) => ({
            key,
            portionIds,
            proteinIds,
            sideIds,
            extraIds,
            ownPack,
            note,
          }));
        return plateEdit.existing ? existing : [...existing, emptyPlate()];
      })()
    : [];

  return (
    // Till fills the screen (shell padding: 20px tablet, 24px laptop).
    <div className="grid h-[calc(100svh-40px)] min-h-[600px] grid-cols-[minmax(0,1fr)_300px] gap-4 lg:grid-cols-[minmax(0,1fr)_330px] xl:h-[calc(100svh-48px)] xl:grid-cols-[minmax(0,1fr)_400px] xl:gap-5">
      <div className="flex min-h-0 min-w-0 flex-col gap-4">
        <PageHeader
          title="Pickup counter"
          subtitle={`Walk-in orders${wide ? " at the window" : ""} · kitchen${wide ? " time now" : ""} ~${KITCHEN_MINUTES} min`}
          actions={
            <Link
              to="/counter/queue"
              className="inline-flex min-h-12 items-center gap-2 rounded-full border border-ink/15 bg-cream-light px-4 text-[15px] font-bold outline-none hover:bg-white focus-visible:ring-2 focus-visible:ring-tomato"
            >
              <img src={bagIcon} alt="" width="16" height="16" />
              {/* Tablet portrait keeps the header on one line: icon + count. */}
              <span className="sr-only lg:not-sr-only">Pickup queue</span>
              <span className="rounded-full bg-leaf px-2 py-0.5 text-xs text-cream-light">
                {readyCount} ready
              </span>
            </Link>
          }
        />

        {paused && (
          <p role="status" className="flex items-center gap-2 rounded-2xl bg-ink px-4 py-3 text-sm font-semibold text-cream-light">
            <img src={wifiOffIcon} alt="" width="18" height="18" />
            You're offline. Keep building the ticket; charging is paused until the internet is back.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex h-11 w-full items-center gap-2 rounded-full border border-ink/15 bg-cream-light px-3.5 focus-within:border-ink sm:w-[170px]">
            <span className="sr-only">Find a dish</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find a dish"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
            />
          </label>
          <div role="group" aria-label="Menu category" className="flex flex-wrap gap-2">
            {categories.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={category === name}
                onClick={() => setCategory(name)}
                className={chipClass(category === name)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pt-1 pb-2">
          {menu.status === "loading" && !menu.data ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3 xl:grid-cols-[repeat(auto-fill,minmax(160px,1fr))]">
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i} aria-hidden="true" className="h-[214px] rounded-[18px] bg-cream-light" />
              ))}
            </div>
          ) : shown.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">No dishes match “{query}”.</p>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3 xl:grid-cols-[repeat(auto-fill,minmax(160px,1fr))]">
              {shown.map((dish) => (
                <CounterDishTile
                  key={dish.id}
                  dish={dish}
                  qty={countInTicket(lines, dish.id)}
                  onAdd={() => addDish(dish)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <TicketPanel
        ticketNumber={nextTicketNumber()}
        customer={customer}
        onCustomerChange={(next) => setDraft((current) => ({ ...current, customer: next }))}
        lines={lines}
        dishById={dishById}
        totals={totals}
        packPrice={PACK_PRICE}
        method={method}
        onMethodChange={(next) => setDraft((current) => ({ ...current, method: next }))}
        onEditPlate={editPlate}
        onQtyChange={changeQty}
        onClear={clearTicket}
        onCharge={() => setPaying(true)}
        disabled={paused}
      />

      {editingDish && (
        <PlateDialog
          key={`${editingDish.id}-${plateEdit.startAt}-${plateEdit.existing}`}
          dish={editingDish}
          initialPlates={editingPlates}
          startAt={plateEdit.startAt}
          packPrice={PACK_PRICE}
          editingExisting={plateEdit.existing}
          onSave={(plates) => savePlates(editingDish.id, plates)}
          onRemoveDish={() => removeDish(editingDish.id)}
          onClose={() => setPlateEdit(null)}
        />
      )}

      {paying && (
        <PaymentDialog
          open
          method={method}
          total={amountDue}
          ticketLabel={`New ticket${customer.name ? ` · ${customer.name}` : ""}`}
          note={totalNote}
          busy={busy}
          onClose={closePayment}
          onComplete={charge}
        />
      )}

      <OrderSentDialog order={sent?.order} printReceipt={sent?.printReceipt} onNewOrder={newOrder} />

      <Toast toast={toast} onDone={clearToast} />
    </div>
  );
};

export default PickupCounter;
