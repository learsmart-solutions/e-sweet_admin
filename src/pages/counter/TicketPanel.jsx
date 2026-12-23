import React, { useId } from "react";
import { buttonStyles } from "../../components/buttonStyles";
import { formatNaira } from "../../lib/format";
import usersIcon from "../../assets/icons/users.svg";
import phoneIcon from "../../assets/icons/phone.svg";
import utensilsIcon from "../../assets/icons/utensils.svg";
import {
  PAYMENT_METHODS,
  kitchenNotes,
  linePrice,
  phoneProblem,
  plateLabels,
  plateSummary,
} from "./counterRules";

// The ticket on the right of the till (Figma "Admin · Pickup counter · New
// walk-in order", 697:17934): customer, lines, totals, payment, Charge.

const PencilIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
    <path d="M10.5 3 13 5.5 6 12.5H3.5V10z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
  </svg>
);

const TrashIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
    <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const PaymentIcon = ({ id }) =>
  id === "transfer" ? (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
      <path d="m14 2-5 12-2-5-5-2z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  ) : id === "pos" ? (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
      <rect x="2" y="3.5" width="12" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M2 6.5h12M4.5 10h3" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  ) : (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
      <rect x="2" y="4" width="12" height="8" rx="1.2" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="8" cy="8" r="1.8" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );

const Field = ({ icon, label, value, onChange, type = "text", inputMode, invalid, describedBy }) => (
  <label
    className={`flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl bg-cream px-3 focus-within:ring-2 focus-within:ring-tomato ${
      invalid ? "ring-2 ring-tomato" : ""
    }`}
  >
    <img src={icon} alt="" width="14" height="14" className="size-3.5 shrink-0" />
    <span className="sr-only">{label}</span>
    <input
      type={type}
      inputMode={inputMode}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={label}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted"
    />
  </label>
);

const QtyStepper = ({ qty, name, onChange }) => (
  <span className="flex shrink-0 items-center rounded-lg bg-cream">
    <button
      type="button"
      onClick={() => onChange(qty - 1)}
      aria-label={qty === 1 ? `Remove ${name}` : `One less ${name}`}
      className="grid size-9 place-items-center rounded-lg text-base font-bold outline-none hover:bg-sand focus-visible:ring-2 focus-visible:ring-tomato"
    >
      −
    </button>
    <span className="w-6 text-center text-xs font-bold" aria-label={`${qty} ${name}`}>
      {qty}×
    </span>
    <button
      type="button"
      onClick={() => onChange(qty + 1)}
      aria-label={`One more ${name}`}
      className="grid size-9 place-items-center rounded-lg text-base font-bold outline-none hover:bg-sand focus-visible:ring-2 focus-visible:ring-tomato"
    >
      +
    </button>
  </span>
);

const TicketPanel = ({
  ticketNumber,
  customer,
  onCustomerChange,
  lines,
  dishById,
  totals,
  packPrice,
  method,
  onMethodChange,
  onEditPlate,
  onQtyChange,
  onClear,
  onCharge,
  disabled,
}) => {
  const labels = plateLabels(lines);
  const notes = kitchenNotes(lines);
  const empty = lines.length === 0;
  const phoneErrorId = useId();
  const phoneError = phoneProblem(customer.phone);

  return (
    <aside
      aria-label={ticketNumber ? `Ticket W-${ticketNumber}` : "New ticket"}
      className="flex min-h-0 flex-col gap-3 rounded-[24px] bg-cream-light p-4 xl:p-5"
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold tracking-[0.08em] text-tomato">WALK-IN · PICKUP</p>
          {/* The API gives the walk-in its call number once it's paid. */}
          <h2 className="font-display text-[22px] font-extrabold">
            {ticketNumber ? `Ticket #W-${ticketNumber}` : "New ticket"}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClear}
          disabled={empty && !customer.name && !customer.phone}
          className="flex min-h-9 items-center gap-1 rounded-full px-2.5 text-[13px] font-semibold text-muted outline-none hover:bg-sand/60 focus-visible:ring-2 focus-visible:ring-tomato disabled:opacity-40"
        >
          <TrashIcon />
          Clear
        </button>
      </div>

      <div className="flex gap-2">
        <Field
          icon={usersIcon}
          label="Customer name"
          value={customer.name}
          onChange={(name) => onCustomerChange({ ...customer, name })}
        />
        <Field
          icon={phoneIcon}
          label="Phone for “ready” SMS"
          type="tel"
          inputMode="tel"
          value={customer.phone}
          onChange={(phone) => onCustomerChange({ ...customer, phone })}
          invalid={Boolean(phoneError)}
          describedBy={phoneError ? phoneErrorId : undefined}
        />
      </div>
      {phoneError && (
        <p id={phoneErrorId} className="-mt-1 text-xs font-semibold text-tomato">
          {phoneError}
        </p>
      )}

      <div className="-mx-1 flex min-h-0 flex-1 flex-col overflow-y-auto px-1">
        {empty ? (
          <p className="m-auto max-w-[240px] py-8 text-center text-sm text-muted">
            Tap a dish to start the ticket. Dishes with a protein or sides open their options.
          </p>
        ) : (
          <ul className="flex flex-col">
            {lines.map((line) => {
              const dish = dishById[line.dishId];
              if (!dish) return null;
              const plate = line.kind === "plate";
              return (
                <li key={line.key} className="flex items-center gap-2.5 border-b border-sand py-2.5 last:border-0">
                  {plate ? (
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-ink text-xs font-bold text-cream-light">
                      {labels[line.key]}
                    </span>
                  ) : (
                    <QtyStepper
                      qty={line.qty}
                      name={dish.name}
                      onChange={(qty) => onQtyChange(line.key, qty)}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{dish.name}</p>
                    {plate && (
                      <p className={`text-xs ${line.portionIds.length || line.proteinIds.length || line.sideIds.length || line.extraIds.length ? "text-tomato" : "text-muted"}`}>
                        {plateSummary(dish, line)}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 text-sm font-bold">{formatNaira(linePrice(dish, line))}</span>
                  {plate && (
                    <button
                      type="button"
                      onClick={() => onEditPlate(line.key)}
                      aria-label={`Change ${labels[line.key]}, ${dish.name}`}
                      className="grid size-9 shrink-0 place-items-center rounded-full text-muted outline-none hover:bg-sand/60 focus-visible:ring-2 focus-visible:ring-tomato"
                    >
                      <PencilIcon />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {notes.length > 0 && (
          <div className="mt-2 flex gap-2 rounded-xl bg-sun/30 px-3 py-2.5 text-[13px] font-bold">
            <img src={utensilsIcon} alt="" width="14" height="14" className="mt-0.5 size-3.5" />
            <p>Kitchen note: {notes.join(" · ")}</p>
          </div>
        )}
      </div>

      <dl className="flex flex-col gap-1 text-[13px]">
        <div className="flex justify-between text-muted">
          <dt>Subtotal</dt>
          <dd className="font-semibold text-ink">{formatNaira(totals.subtotal)}</dd>
        </div>
        <div className="flex justify-between text-muted">
          <dt>
            Take-away packs ({totals.packs} × {formatNaira(packPrice)})
          </dt>
          <dd className="font-semibold text-ink">{formatNaira(totals.packsTotal)}</dd>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <dt className="font-display text-lg font-extrabold">Total</dt>
          <dd className="font-display text-[26px] font-extrabold">{formatNaira(totals.total)}</dd>
        </div>
      </dl>

      <fieldset>
        <legend className="mb-2 text-[13px] font-bold">Payment</legend>
        <div className="grid grid-cols-3 gap-2">
          {PAYMENT_METHODS.map(({ id, label }) => {
            const selected = method === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={selected}
                onClick={() => onMethodChange(id)}
                className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-1 text-[13px] font-bold whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-tomato ${
                  selected ? "bg-ink text-cream-light" : "bg-cream hover:bg-sand/70"
                }`}
              >
                <PaymentIcon id={id} />
                {label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <button
        type="button"
        onClick={onCharge}
        disabled={empty || disabled || Boolean(phoneError)}
        className={`${buttonStyles.red} w-full text-[17px]`}
      >
        Charge {formatNaira(totals.total)} →
      </button>
    </aside>
  );
};

export default TicketPanel;
