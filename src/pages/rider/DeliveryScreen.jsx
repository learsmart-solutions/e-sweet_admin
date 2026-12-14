import React, { useState } from "react";
import { Link } from "../../lib/router";
import { DELIVERY_FAILED_REASONS } from "../../lib/api";
import DeliveryMap from "./DeliveryMap";
import { bigButton, internationalPhone, itemCount, itemsLine } from "./riderStyles";
import pinIcon from "../../assets/rider/pin.svg";
import phoneIcon from "../../assets/rider/phone.svg";
import whatsappIcon from "../../assets/rider/whatsapp.svg";
import navigationIcon from "../../assets/rider/navigation.svg";
import cashIcon from "../../assets/rider/cash-light.svg";

// Figma "Rider · Current delivery · Pick up" (455:14445) and "· Deliver"
// (455:14516). Step 1 is an order ready at the kitchen ("Picked up");
// step 2 is on the road ("Mark as delivered"). Every delivery is paid
// online, so the green box reminds the rider there's nothing to collect.
// On the road, "Couldn't deliver" records a failed delivery with a reason
// (no Figma frame yet).
const contactButton =
  "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl px-1.5 py-3 text-sm font-bold outline-none focus-visible:ring-2 focus-visible:ring-tomato focus-visible:ring-offset-2";

// Picks why the delivery failed, then confirms.
const CouldntDeliver = ({ busy, onConfirm, onBack }) => {
  const [reason, setReason] = useState(null);
  return (
    <section aria-labelledby="couldnt-deliver" className="flex flex-col gap-3 rounded-[18px] bg-cream-light p-4">
      <h2 id="couldnt-deliver" className="font-display text-xl font-extrabold">
        Why couldn't you deliver it?
      </h2>
      <div role="radiogroup" aria-labelledby="couldnt-deliver" className="flex flex-col gap-2">
        {DELIVERY_FAILED_REASONS.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={reason === option}
            onClick={() => setReason(option)}
            className={`min-h-12 rounded-2xl px-4 text-left text-[15px] font-bold outline-none focus-visible:ring-2 focus-visible:ring-tomato ${
              reason === option ? "bg-ink text-cream-light" : "border-2 border-ink/15 bg-cream"
            }`}
          >
            {option}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted">Bring the food back to the kitchen. The staff will see your reason.</p>
      <button
        type="button"
        onClick={() => onConfirm(reason)}
        disabled={busy || !reason}
        className={`${bigButton} bg-tomato text-cream-light`}
      >
        {busy ? "Saving…" : "Couldn't deliver"}
      </button>
      <button type="button" onClick={onBack} disabled={busy} className="py-2 text-sm font-bold underline">
        Back to the delivery
      </button>
    </section>
  );
};

const DeliveryScreen = ({ order, riderName, busy, onPickedUp, onDelivered, onFailed, showBack }) => {
  const onTheWay = order.status === "On the way";
  const [failing, setFailing] = useState(false);
  const phone = internationalPhone(order.customer.phone);
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    order.address,
  )}`;

  return (
    <main className="flex flex-1 flex-col gap-3 px-4 pt-3.5 pb-3">
      {showBack && (
        <Link to="/driver" className="w-fit text-sm font-bold text-muted underline">
          ← All deliveries
        </Link>
      )}
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-px">
          <p className="text-xs font-bold tracking-[0.06em] text-tomato uppercase">
            {onTheWay ? "Step 2 · Deliver" : "Step 1 · Pick up at kitchen"}
          </p>
          <h1 className="font-display text-[30px] font-extrabold">{order.code}</h1>
        </div>
        <p className="text-[15px] font-bold text-muted">{itemCount(order.items)} items</p>
      </div>

      <DeliveryMap order={order} riderName={riderName} />

      <section aria-label="Customer" className="flex flex-col gap-1.5 rounded-[18px] bg-cream-light p-3.5">
        <p className="font-display text-xl font-extrabold">{order.customer.name}</p>
        <p className="font-semibold">{order.address}</p>
        {order.landmark && (
          <p className="flex items-center gap-1.5 rounded-[10px] bg-sun/30 px-2.5 py-2 text-sm font-semibold">
            <img src={pinIcon} alt="" width="16" height="16" className="shrink-0" />
            Landmark: {order.landmark}
          </p>
        )}
      </section>

      <div className="flex gap-2">
        <a href={`tel:+${phone}`} className={`${contactButton} bg-ink text-cream-light`}>
          <img src={phoneIcon} alt="" width="24" height="24" />
          Call
        </a>
        <a
          href={`https://wa.me/${phone}`}
          target="_blank"
          rel="noreferrer"
          className={`${contactButton} bg-leaf text-cream-light`}
        >
          <img src={whatsappIcon} alt="" width="24" height="24" />
          WhatsApp
        </a>
        <a
          href={directions}
          target="_blank"
          rel="noreferrer"
          className={`${contactButton} border-2 border-ink bg-cream-light`}
        >
          <img src={navigationIcon} alt="" width="24" height="24" />
          Directions
        </a>
      </div>

      <section
        aria-label="Payment"
        className="flex items-center gap-3 rounded-[18px] bg-leaf p-4 text-cream-light"
      >
        <img src={cashIcon} alt="" width="28" height="28" />
        <div className="flex min-w-0 flex-col gap-px">
          <p className="font-display text-[22px] leading-tight font-extrabold">Paid online</p>
          <p className="text-[13px] font-semibold">Nothing to collect</p>
        </div>
      </section>

      <p className="text-[15px] font-semibold whitespace-pre-wrap">{itemsLine(order.items)}</p>
      {order.note && <p className="text-sm text-muted">Note: {order.note}</p>}

      <div className="mt-auto flex flex-col gap-3 pt-4">
        {/* No "location shared" line: the API doesn't take drivers' locations yet. */}
        {onTheWay && failing ? (
          <CouldntDeliver busy={busy} onConfirm={onFailed} onBack={() => setFailing(false)} />
        ) : onTheWay ? (
          <>
            <button
              type="button"
              onClick={onDelivered}
              disabled={busy}
              className={`${bigButton} bg-ink text-cream-light`}
            >
              {busy ? "Saving…" : "Mark as delivered"}
            </button>
            <button
              type="button"
              onClick={() => setFailing(true)}
              disabled={busy}
              className="py-2 text-[15px] font-bold text-tomato underline"
            >
              Couldn't deliver
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onPickedUp}
            disabled={busy}
            className={`${bigButton} bg-tomato text-cream-light`}
          >
            {busy ? "Saving…" : "Picked up"}
          </button>
        )}
      </div>
    </main>
  );
};

export default DeliveryScreen;
