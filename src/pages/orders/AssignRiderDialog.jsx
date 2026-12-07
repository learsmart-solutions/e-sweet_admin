import React, { useId } from "react";
import useModal from "../../hooks/useModal";
import StatusPill from "../../components/ui/StatusPill";
import closeIcon from "../../assets/icons/close.svg";

// Picks a rider for a delivery that's ready. Only Available riders can be
// picked; the rest are listed so staff can see why they're missing.
// (No Figma frame yet: built from the Dispatch panel's rider rows.)
const AssignRiderDialog = ({ order, riders, busy, onPick, onClose }) => {
  const titleId = useId();
  const boxRef = useModal(Boolean(order), onClose);

  if (!order) return null;

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center px-6">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-ink/50"
      />
      <section
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex w-full max-w-[400px] flex-col gap-3 rounded-[24px] bg-cream-light p-6"
      >
        <div className="flex items-center gap-2">
          <h2 id={titleId} className="flex-1 font-display text-xl font-extrabold">
            Assign a driver to {order.code}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-9 shrink-0 place-items-center rounded-full border-[1.5px] border-ink outline-none hover:bg-sand focus-visible:ring-2 focus-visible:ring-tomato"
          >
            <img src={closeIcon} alt="" width="18" height="18" />
          </button>
        </div>
        <p className="text-sm text-muted">{order.address}</p>
        <ul className="flex flex-col gap-2">
          {riders.map((rider) => {
            // A driver already collecting another order isn't free yet.
            const free = rider.status === "Available" && !rider.pickup;
            return (
              <li key={rider.id}>
                <button
                  type="button"
                  disabled={!free || busy}
                  onClick={() => onPick(rider)}
                  className="flex min-h-14 w-full items-center gap-2.5 rounded-[14px] bg-cream px-3 py-2.5 text-left outline-none hover:bg-sand/70 focus-visible:ring-2 focus-visible:ring-tomato disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-cream"
                >
                  <span className="grid size-[30px] place-items-center rounded-full bg-ink font-display text-sm font-extrabold text-cream-light">
                    {rider.name.charAt(0)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{rider.name}</span>
                    <span className="block text-xs text-muted">
                      {rider.pickup ? `Picking up ${rider.pickup.code}` : rider.bike}
                    </span>
                  </span>
                  <StatusPill status={rider.status} />
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
};

export default AssignRiderDialog;
