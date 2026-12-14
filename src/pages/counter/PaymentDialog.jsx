import React, { useRef, useState } from "react";
import { buttonStyles } from "../../components/buttonStyles";
import Switch from "../../components/ui/Switch";
import { formatNaira } from "../../lib/format";
import printerIcon from "../../assets/icons/printer.svg";
import CounterModal from "./CounterModal";
import { MAX_CASH_OVER, cashSuggestions, paymentLabel } from "./counterRules";

// Figma "Admin · Pickup counter · Cash payment" (698:18275). Cash works out
// the change. Transfer and POS card have no Figma frame yet: they ask staff
// to check the money has arrived before the order goes to the kitchen.

const confirmText = {
  transfer: "Check the transfer has landed in the e'sweet account before you send the order.",
  pos: "Wait for the POS terminal to print “Approved” before you send the order.",
};

const CashIcon = () => (
  <svg viewBox="0 0 20 20" width="20" height="20" fill="none" aria-hidden="true">
    <rect x="2.5" y="5" width="15" height="10" rx="1.5" stroke="#FFFBF3" strokeWidth="1.6" />
    <circle cx="10" cy="10" r="2.2" stroke="#FFFBF3" strokeWidth="1.6" />
  </svg>
);

// `note` explains a total that changed after the server priced the order.
const PaymentDialog = ({ open, method, total, ticketLabel, note, busy, onClose, onComplete }) => {
  const [received, setReceived] = useState("");
  const [printReceipt, setPrintReceipt] = useState(true);
  const inputRef = useRef(null);

  if (!open) return null;

  const isCash = method === "cash";
  const amount = Number(received.replace(/\D/g, "")) || 0;
  const change = amount - total;
  const enough = !isCash || amount >= total;
  const tooMuch = isCash && change > MAX_CASH_OVER;

  const complete = () =>
    onComplete({
      method,
      received: isCash ? amount : null,
      change: isCash ? change : null,
      printReceipt,
    });

  return (
    <CounterModal
      open
      onClose={busy ? undefined : onClose}
      width={460}
      initialFocusRef={isCash ? inputRef : undefined}
      header={
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-leaf">
            <CashIcon />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-xl font-extrabold">{paymentLabel(method)} payment</h2>
            <p className="truncate text-xs text-muted">{ticketLabel}</p>
          </div>
        </div>
      }
    >
      {note && (
        <p role="alert" className="rounded-2xl bg-tomato/10 px-4 py-3 text-sm font-bold text-tomato">
          {note}
        </p>
      )}
      <div className="flex items-center justify-between rounded-2xl bg-cream px-4 py-4">
        <span className="text-[15px] font-semibold">Amount due</span>
        <span className="font-display text-[28px] font-extrabold">{formatNaira(total)}</span>
      </div>

      {isCash ? (
        <>
          <label className="flex flex-col gap-2">
            <span className="text-[13px] font-bold">Cash received</span>
            <span className="flex h-16 items-center rounded-2xl border-2 border-tomato bg-cream-light px-4 focus-within:ring-2 focus-within:ring-tomato/30">
              <span className="font-display text-2xl font-extrabold">₦</span>
              <input
                ref={inputRef}
                inputMode="numeric"
                value={received ? Number(received).toLocaleString("en-NG") : ""}
                onChange={(event) => setReceived(event.target.value.replace(/\D/g, ""))}
                placeholder="0"
                aria-describedby="change-to-give"
                className="min-w-0 flex-1 bg-transparent font-display text-2xl font-extrabold outline-none placeholder:text-muted/60"
              />
            </span>
          </label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {cashSuggestions(total).map(({ label, amount: quick }) => {
              const selected = amount === quick;
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setReceived(String(quick))}
                  className={`min-h-11 rounded-full px-2 text-xs font-bold whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-tomato ${
                    selected ? "bg-ink text-cream-light" : "border border-ink/20 bg-cream-light hover:border-ink/50"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <div
            id="change-to-give"
            aria-live="polite"
            className={`flex items-center justify-between rounded-2xl px-4 py-4 text-cream-light ${
              amount === 0 ? "bg-ink/40" : enough && !tooMuch ? "bg-leaf" : "bg-tomato"
            }`}
          >
            <div>
              <p className="text-sm font-bold">
                {amount === 0 ? "Change to give" : tooMuch ? "Check the amount" : enough ? "Change to give" : "Not enough cash"}
              </p>
              <p className="text-xs opacity-90">
                {amount === 0
                  ? "Type or tap what the customer handed over"
                  : tooMuch
                    ? `That's more than ${formatNaira(MAX_CASH_OVER)} over the total`
                    : enough
                      ? "Count it back to the customer"
                      : `${formatNaira(-change)} short`}
              </p>
            </div>
            <p className="font-display text-[30px] font-extrabold">
              {formatNaira(enough ? Math.max(0, change) : 0)}
            </p>
          </div>
        </>
      ) : (
        <p className="rounded-2xl bg-sun/30 px-4 py-3 text-sm font-semibold">{confirmText[method]}</p>
      )}

      <div className="flex items-center gap-3 rounded-2xl bg-cream px-4 py-3">
        <img src={printerIcon} alt="" width="16" height="16" />
        <span aria-hidden="true" className="flex-1 text-sm font-semibold">
          Print receipt (80 mm)
        </span>
        <Switch checked={printReceipt} onChange={setPrintReceipt} label="Print receipt (80 mm)" />
      </div>

      <button
        type="button"
        disabled={!enough || tooMuch || (isCash && amount === 0) || busy}
        onClick={complete}
        className={`${buttonStyles.red} w-full`}
      >
        {busy ? "Sending…" : isCash ? "Complete & send to kitchen →" : "Payment received · send to kitchen →"}
      </button>
    </CounterModal>
  );
};

export default PaymentDialog;
