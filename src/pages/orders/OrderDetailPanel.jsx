import React, { useState } from "react";
import SidePanel, { PanelLabel, PanelSection } from "../../components/ui/SidePanel";
import StatusPill from "../../components/ui/StatusPill";
import { buttonStyles } from "../../components/buttonStyles";
import { formatClock, formatDay, formatNaira } from "../../lib/format";
import phoneIcon from "../../assets/icons/phone.svg";
import whatsappIcon from "../../assets/icons/whatsapp.svg";
import mapPinIcon from "../../assets/icons/map-pin.svg";
import utensilsIcon from "../../assets/icons/utensils.svg";
import printerIcon from "../../assets/icons/printer.svg";
import KitchenWaiting from "./KitchenWaiting";
import ReceiptDialog from "../../components/receipt/ReceiptDialog";
import {
  cancellable,
  inKitchen,
  isDelivery,
  nextStep,
  readyStatus,
  whatsappLink,
} from "./boardRules";

// Figma "Admin · Live orders · Order detail" (446:10896): opens when staff
// tap an order code on the board.

const timeline = (order) => {
  const at = (status) => order.history.find((entry) => entry.status === status)?.at;
  const steps = [
    { label: `Order placed · ${order.payment.toLowerCase()}`, at: at("Placed") },
    { label: "Sent to kitchen", at: at("Sent to kitchen") },
    {
      label: `${readyStatus(order)}${
        order.history.some((entry) => entry.by === "chef") ? " · marked by the chef" : ""
      }`,
      at: at(readyStatus(order)),
    },
  ];
  if (isDelivery(order)) steps.push({ label: "On the way", at: at("On the way") });
  steps.push({
    label: isDelivery(order) ? "Completed" : "Collected",
    at: at("Completed"),
  });
  if (order.status === "Cancelled") {
    steps.push({
      label: `Cancelled${order.cancelReason ? ` · ${order.cancelReason}` : ""}`,
      at: at("Cancelled"),
      cancelled: true,
    });
  }
  return steps;
};

const MoneyRow = ({ label, amount }) => (
  <div className="flex justify-between text-[13px] text-muted">
    <dt>{label}</dt>
    <dd className="font-semibold text-ink">{formatNaira(amount)}</dd>
  </div>
);

// Receipts come from GET /kitchen/orders/{code}/receipt, which only admins
// and attendants may read.
const RECEIPT_ROLES = new Set(["admin", "attendant"]);

const OrderDetailPanel = ({ order, rider, role, disabled, onClose, onStep, onCancel }) => {
  const step = order ? nextStep(order) : null;
  const delivery = order && isDelivery(order);
  const [receiptFor, setReceiptFor] = useState(null); // { id, code }

  return (
    <SidePanel
      open={Boolean(order)}
      onClose={onClose}
      title={order?.code}
      badges={
        order && (
          <>
            {order.isNew && <StatusPill status="New" />}
            <StatusPill status={order.status} />
          </>
        )
      }
      subtitle={
        order &&
        `${delivery ? "Delivery" : "Pickup"} · ordered ${formatClock(order.placedAt)} · ${formatDay(
          order.placedAt,
        )}`
      }
      footer={
        order && (
          <>
            {RECEIPT_ROLES.has(role) && (
              <button
                type="button"
                onClick={() => setReceiptFor({ id: order.id, code: order.code })}
                className={`${buttonStyles.ghost} w-full py-3.5 text-[15px]`}
              >
                <img src={printerIcon} alt="" width="16" height="16" />
                Print receipt (80 mm)
              </button>
            )}
            {inKitchen(order) && <KitchenWaiting />}
            {step && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onStep(order, step)}
                className={`${buttonStyles.ink} w-full`}
              >
                {step.label}
              </button>
            )}
            {cancellable(order, role) && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onCancel(order)}
                className="mx-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold text-tomato outline-none hover:bg-tomato/10 focus-visible:ring-2 focus-visible:ring-tomato disabled:cursor-not-allowed disabled:opacity-50"
              >
                <svg viewBox="0 0 14 14" width="14" height="14" fill="none" aria-hidden="true">
                  <path d="m3.5 3.5 7 7m0-7-7 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                Cancel order
              </button>
            )}
          </>
        )
      }
    >
      {order && (
        <>
          <PanelSection>
            <div className="flex flex-wrap items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="font-bold">{order.customer.name}</p>
                <p className="text-sm text-muted">{order.customer.phone || "No phone number"}</p>
              </div>
              {/* Walk-ins don't have to give a number; no links that go nowhere. */}
              {order.customer.phone && (
                <>
                  <a
                    href={`tel:${order.customer.phone.replace(/\s+/g, "")}`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 border-ink bg-cream-light px-3 text-[13px] font-bold outline-none hover:bg-white focus-visible:ring-2 focus-visible:ring-tomato"
                  >
                    <img src={phoneIcon} alt="" width="14" height="14" />
                    Call
                  </a>
                  <a
                    href={whatsappLink(order.customer.phone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-leaf px-3 text-[13px] font-bold text-cream-light outline-none hover:brightness-110 focus-visible:ring-2 focus-visible:ring-tomato"
                  >
                    <img src={whatsappIcon} alt="" width="16" height="16" className="brightness-0 invert" />
                    WhatsApp
                  </a>
                </>
              )}
            </div>
            {delivery && order.address && (
              <div className="flex gap-2">
                <img src={mapPinIcon} alt="" width="16" height="16" className="mt-0.5 size-4" />
                <div>
                  <p className="text-sm font-bold">{order.address}</p>
                  {order.landmark && (
                    <p className="text-[13px] text-muted">Landmark: {order.landmark}</p>
                  )}
                </div>
              </div>
            )}
            {rider && (
              <p className="text-[13px] text-muted">
                Driver: <span className="font-bold text-ink">{rider.name}</span> · {rider.phone}
              </p>
            )}
          </PanelSection>

          <PanelLabel>Items</PanelLabel>
          <ul className="flex flex-col gap-2.5">
            {order.items.map((item) => (
              <li key={item.id} className="flex gap-2.5">
                <span className="font-display font-extrabold text-tomato">{item.qty}×</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-bold">{item.name}</span>
                  {item.options && (
                    <span className="text-[13px] text-muted">{item.options}</span>
                  )}
                </span>
                {item.price != null && <span className="text-sm font-bold">{formatNaira(item.price)}</span>}
              </li>
            ))}
          </ul>

          {order.note && (
            <p className="flex items-center gap-2 rounded-xl bg-sun/30 px-3.5 py-2.5 text-sm font-bold">
              <img src={utensilsIcon} alt="" width="16" height="16" className="size-4" />
              Kitchen note: {order.note}
            </p>
          )}

          <PanelSection>
            <dl className="flex flex-col gap-1.5">
              {order.subtotal != null && <MoneyRow label="Subtotal" amount={order.subtotal} />}
              {order.packs != null && <MoneyRow label="Packs" amount={order.packs} />}
              {delivery && order.deliveryFee != null && (
                <MoneyRow label="Delivery fee" amount={order.deliveryFee} />
              )}
              {/* The kitchen board has no prices, so web orders show the
                  pack count and how they were paid. */}
              {order.subtotal == null && order.packCount != null && (
                <div className="flex justify-between text-[13px] text-muted">
                  <dt>Take-away packs</dt>
                  <dd className="font-semibold text-ink">{order.packCount}</dd>
                </div>
              )}
              <div className="flex items-center justify-between text-[15px] font-bold">
                <dt>{order.total != null ? `Total · ${order.payment}` : order.payment}</dt>
                {order.total != null && (
                  <dd className="font-display text-lg font-extrabold">
                    {formatNaira(order.total)}
                  </dd>
                )}
              </div>
            </dl>
          </PanelSection>

          <PanelLabel>Timeline</PanelLabel>
          <ol className="flex flex-col gap-2">
            {timeline(order).map((entry) => (
              <li
                key={entry.label}
                className={`flex items-center gap-2.5 text-sm ${
                  entry.at ? "font-bold" : "text-muted"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`size-2.5 shrink-0 rounded-full ${
                    entry.cancelled ? "bg-ink" : entry.at ? "bg-tomato" : "bg-sand"
                  }`}
                />
                <span className="w-11 shrink-0 font-semibold text-muted">
                  {entry.at ? formatClock(entry.at) : "—"}
                </span>
                {entry.label}
                {!entry.at && <span className="sr-only"> (not yet)</span>}
              </li>
            ))}
          </ol>
        </>
      )}

      <ReceiptDialog
        orderId={receiptFor?.id}
        orderCode={receiptFor?.code}
        onClose={() => setReceiptFor(null)}
      />
    </SidePanel>
  );
};

export default OrderDetailPanel;
