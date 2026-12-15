import React, { useId, useRef } from "react";
import { Link } from "../../lib/router";
import { buttonStyles } from "../../components/buttonStyles";
import { formatNaira } from "../../lib/format";
import CounterModal from "./CounterModal";
import CounterReceiptStatus from "../../components/receipt/CounterReceiptStatus";
import { KITCHEN_MINUTES, orderSummary, paymentLabel } from "./counterRules";

// Figma "Admin · Pickup counter · Order sent" (699:18473): the number to
// tell the customer, and what was paid. It has to be answered with a
// button, so a stray tap outside can't hide the number.

const Tick = () => (
  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" aria-hidden="true">
    <path d="m5 12.5 4.5 4.5L19 7.5" stroke="#FFFBF3" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const Row = ({ label, children }) => (
  <div className="flex justify-between gap-4 text-[13px]">
    <dt className="text-muted">{label}</dt>
    <dd className="text-right font-semibold">{children}</dd>
  </div>
);

const OrderSentDialog = ({ order, printReceipt, onNewOrder }) => {
  const newOrderRef = useRef(null);
  // The dialog's name is its heading, not the whole text inside it.
  const titleId = useId();
  if (!order) return null;

  const cash = order.paymentMethod === "cash";

  return (
    <CounterModal open width={460} initialFocusRef={newOrderRef} labelledBy={titleId}>
      <div className="flex flex-col items-center gap-4 pt-2 text-center">
        <span className="grid size-14 place-items-center rounded-full bg-leaf">
          <Tick />
        </span>
        <h2 id={titleId} className="font-display text-2xl font-extrabold">
          Sent to the kitchen
        </h2>

        <div className="w-full rounded-[20px] bg-tomato px-4 py-5 text-cream-light">
          <p className="text-[11px] font-bold tracking-[0.08em]">TELL THE CUSTOMER THEIR NUMBER</p>
          <p className="font-display text-[64px] leading-none font-extrabold" aria-label={`Number ${order.ticketNumber}`}>
            {order.ticketNumber}
          </p>
          <p className="mt-2 text-sm font-semibold">
            {order.customer.name} · ready in about {KITCHEN_MINUTES} min
          </p>
        </div>

        <dl className="flex w-full flex-col gap-1.5 rounded-2xl bg-cream px-4 py-3 text-left">
          <Row label="Paid">
            {paymentLabel(order.paymentMethod)}
            {cash && order.cashReceived ? ` ${formatNaira(order.cashReceived)}` : ` ${formatNaira(order.total)}`}
          </Row>
          {cash && <Row label="Change given">{formatNaira(order.change ?? 0)}</Row>}
          <Row label="Order">{orderSummary(order.items)}</Row>
          <Row label="Receipt">
            <CounterReceiptStatus key={order.id} orderId={order.id} printNow={printReceipt} />
          </Row>
        </dl>

        <p className="text-xs leading-5 text-muted">
          It now shows in Live orders → Pending as “Pickup · Walk-in”. When the kitchen marks it
          ready, number {order.ticketNumber} appears on the Pickup queue.
        </p>

        <div className="grid w-full grid-cols-2 gap-3">
          <Link to="/orders" className={`${buttonStyles.ghost} px-4`}>
            View in Live orders
          </Link>
          <button ref={newOrderRef} type="button" onClick={onNewOrder} className={`${buttonStyles.red} px-4`}>
            New order →
          </button>
        </div>
      </div>
    </CounterModal>
  );
};

export default OrderSentDialog;
