import React from "react";
import { buttonStyles } from "../buttonStyles";
import { formatNaira, formatWaiting } from "../../lib/format";
import clockIcon from "../../assets/icons/clock.svg";
import truckIcon from "../../assets/icons/truck.svg";
import bagIcon from "../../assets/icons/bag.svg";

// Figma "Order card" (444:10876). One card per order on the Live orders
// board. The main button moves the order on (e.g. Send to kitchen, Mark
// collected); "Assign a driver" shows on delivery orders in the Ready
// column. Deliveries have no "completed" button: the driver marks them
// delivered in the driver app.
//
// Props:
//   order          an order from src/data/orders.js
//   actionLabel    main button text; leave out for no button
//   onAction       main button click
//   onAssignRider  shows "Assign a driver" when set
//   onOpen         tapping the card (or its order code) opens its detail panel
//   state          "default" | "new" (red outline, NEW tag) | "done" (faded)
//   disabled       pauses both buttons (e.g. while the kitchen is offline)
//   timeLabel      replaces the waiting time top right ("For 13:30")
//   children       extra lines under the buttons (e.g. "Musa is on the way")
const OrderCard = ({
  order,
  actionLabel,
  onAction,
  onAssignRider,
  onOpen,
  state = "default",
  now,
  disabled = false,
  timeLabel,
  children,
}) => {
  const isNew = state === "new";
  const isDone = state === "done";
  const isDelivery = order.type === "delivery";

  return (
    <article
      aria-label={`Order ${order.code}`}
      className={`relative flex w-full flex-col gap-2.5 rounded-[18px] bg-cream-light p-3.5 ${
        onOpen ? "cursor-pointer transition-shadow hover:shadow-[0_6px_14px_rgba(21,19,18,0.08)]" : ""
      } ${
        isNew
          ? "border-2 border-tomato shadow-[0_6px_9px_rgba(214,38,31,0.25)]"
          : "border border-sand"
      } ${isDone ? "opacity-75" : ""}`}
    >
      <div className="flex items-center gap-1.5">
        {onOpen ? (
          // The code is the real button; its ::after stretches over the
          // whole card so a tap anywhere opens it (the counter is a touch
          // screen). The action buttons sit above it with `relative z-10`.
          <button
            type="button"
            onClick={onOpen}
            className="rounded font-display text-[17px] font-extrabold outline-none after:absolute after:inset-0 after:rounded-[18px] after:content-[''] hover:underline focus-visible:after:ring-2 focus-visible:after:ring-tomato"
          >
            {order.code}
          </button>
        ) : (
          <p className="font-display text-[17px] font-extrabold">{order.code}</p>
        )}
        {isNew && (
          <span className="rounded-full bg-tomato px-[7px] py-0.5 text-[10px] font-bold tracking-[0.06em] text-cream-light">
            NEW
          </span>
        )}
        <span className="ml-auto flex items-center gap-1 text-xs font-semibold text-muted">
          <img src={clockIcon} alt="" width="14" height="14" />
          {timeLabel ?? (
            <>
              <span className="sr-only">Waiting </span>
              {formatWaiting(order.placedAt, now)}
            </>
          )}
        </span>
      </div>

      <span className="flex w-fit items-center gap-1 rounded-full bg-cream px-2 py-[3px] text-xs font-bold">
        <img src={isDelivery ? truckIcon : bagIcon} alt="" width="13" height="13" />
        {isDelivery ? "Delivery" : "Pickup"}
        {order.scheduledFor && " · Scheduled"}
        {order.walkIn && " · Walk-in"}
      </span>

      <ul className="text-sm leading-5">
        {order.items.map((item) => (
          <li key={item.id}>
            {item.qty}× {item.name}
            {item.options && (
              <span className="block pl-[18px] text-ink">{item.options}</span>
            )}
          </li>
        ))}
      </ul>

      {order.note && (
        <p className="rounded-[10px] bg-sun/30 px-2.5 py-1.5 text-xs font-semibold">
          Note: {order.note}
        </p>
      )}

      <hr className="border-sand" />

      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-px">
          <p className="truncate text-[13px] font-bold">{order.customer.name}</p>
          <p className="truncate text-xs text-muted">{order.payment}</p>
        </div>
        {/* Board orders carry no prices; walk-ins placed here do. */}
        {order.total != null && (
          <p className="font-display text-[17px] font-extrabold">
            {formatNaira(order.total)}
          </p>
        )}
      </div>

      {actionLabel && (
        <button
          type="button"
          onClick={onAction}
          disabled={isDone || disabled}
          className={`${buttonStyles.ink} relative z-10 w-full ${isDone ? "disabled:opacity-100" : ""}`}
        >
          {actionLabel}
        </button>
      )}
      {onAssignRider && (
        <button
          type="button"
          onClick={onAssignRider}
          disabled={disabled}
          className={`${buttonStyles.ghost} relative z-10 w-full bg-cream-light/75`}
        >
          Assign a driver
        </button>
      )}
      {children}
    </article>
  );
};

export default OrderCard;
