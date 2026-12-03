import React, { useId, useRef } from "react";
import useModal from "../../hooks/useModal";
import { buttonStyles } from "../buttonStyles";
import alertIcon from "../../assets/icons/alert.svg";

// Figma "Dialog" (446:11216, "Cancel order #ES-1051?"). Use it before
// anything that can't be undone: cancelling an order, removing a team
// member, deleting a dish.
//
//   <ConfirmDialog
//     open={confirming}
//     title="Cancel order #ES-1051?"
//     confirmLabel="Cancel order"
//     cancelLabel="Keep order"
//     note="Can't be undone."
//     onConfirm={cancelOrder}
//     onCancel={() => setConfirming(false)}
//   >
//     Ada O. will get a WhatsApp message that the order was cancelled.
//   </ConfirmDialog>
//
// `extra` goes between the text and the buttons (e.g. reason chips).
// Focus starts on the safe button, so a stray Enter doesn't confirm.
const ConfirmDialog = ({
  open,
  title,
  children,
  extra,
  confirmLabel,
  cancelLabel = "Go back",
  note,
  busy = false,
  onConfirm,
  onCancel,
}) => {
  const titleId = useId();
  const bodyId = useId();
  const cancelRef = useRef(null);
  const dialogRef = useModal(open, onCancel, cancelRef);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center px-6">
      <button
        type="button"
        aria-label={cancelLabel}
        tabIndex={-1}
        onClick={onCancel}
        className="absolute inset-0 cursor-default bg-ink/50"
      />
      <section
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={children ? bodyId : undefined}
        className="relative flex w-full max-w-[440px] flex-col items-center gap-3.5 rounded-[24px] bg-cream-light p-7 text-center"
      >
        <span className="grid size-14 place-items-center rounded-full bg-tomato">
          <img src={alertIcon} alt="" width="26" height="26" />
        </span>
        <h2 id={titleId} className="font-display text-2xl font-extrabold">
          {title}
        </h2>
        {children && (
          <p id={bodyId} className="text-sm leading-5 text-muted">
            {children}
          </p>
        )}
        {extra && <div className="w-full text-left">{extra}</div>}
        <div className="flex w-full gap-2.5">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className={`${buttonStyles.ghost} min-w-0 flex-1 px-4`}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            aria-busy={busy}
            className={`${buttonStyles.red} min-w-0 flex-1 px-4`}
          >
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
        {note && <p className="text-xs text-muted">{note}</p>}
      </section>
    </div>
  );
};

export default ConfirmDialog;
