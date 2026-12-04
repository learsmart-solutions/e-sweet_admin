import React from "react";
import { buttonStyles } from "../buttonStyles";
import { formatNaira, formatWaiting } from "../../lib/format";
import clockIcon from "../../assets/icons/clock.svg";
import truckIcon from "../../assets/icons/truck.svg";
import bagIcon from "../../assets/icons/bag.svg";

// Figma "Order card" (444:10876). One card per order on the Live orders
// board. The main button moves the order on (Mark ready for dispatch /
// pickup, then Mark completed / collected); "Assign a driver" shows on
// delivery orders in the Ready column.
//
// Props:
//   order          an order from src/data/orders.js
//   actionLabel    main button text; leave out for no button
//   onAction       main button click
//   onAssignRider  shows "Assign a driver" when set
//   onOpen         clicking the order code opens its detail panel
//   state          "default" | "new" (red outline, NEW tag) | "done" (faded)
const OrderCard = ({
  order,
  actionLabel,
  onAction,
  onAssignRider,
  onOpen,
  state = "default",
  now,
}) => {
  const isNew = state === "new";
  const isDone = state === "done";
  const isDelivery = order.type === "delivery";

  return (
    <article
      aria-label={`Order ${order.code}`}
      className={`flex w-full flex-col gap-2.5 rounded-[18px] bg-cream-light p-3.5 ${
        isNew
          ? "border-2 border-tomato shadow-[0_6px_9px_rgba(214,38,31,0.25)]"
          : "border border-sand"
      } ${isDone ? "opacity-75" : ""}`}
    >
      <div className="flex items-center gap-1.5">
        {onOpen ? (
          <button
            type="button"
            onClick={onOpen}
            className="rounded font-display text-[17px] font-extrabold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-tomato"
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
          <span className="sr-only">Waiting </span>
          {formatWaiting(order.placedAt, now)}
        </span>
      </div>

      <span className="flex w-fit items-center gap-1 rounded-full bg-cream px-2 py-[3px] text-xs font-bold">
        <img src={isDelivery ? truckIcon : bagIcon} alt="" width="13" height="13" />
        {isDelivery ? "Delivery" : "Pickup"}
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
        <p className="font-display text-[17px] font-extrabold">
          {formatNaira(order.total)}
        </p>
      </div>

      {actionLabel && (
        <button
          type="button"
          onClick={onAction}
          disabled={isDone}
          className={`${buttonStyles.ink} w-full disabled:opacity-100`}
        >
          {actionLabel}
        </button>
      )}
      {onAssignRider && (
        <button
          type="button"
          onClick={onAssignRider}
          className={`${buttonStyles.ghost} w-full bg-cream-light/75`}
        >
          Assign a driver
        </button>
      )}
    </article>
  );
};

export default OrderCard;
