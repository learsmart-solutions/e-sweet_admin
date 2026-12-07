import React, { useId } from "react";
import useModal from "../../hooks/useModal";
import closeIcon from "../../assets/icons/close.svg";

// The centred white box the counter's pop-ups share (Plate options, Cash
// payment, Order sent). useModal handles focus, Tab, Escape and scroll lock.
//
//   header   left of the close button (icon + title)
//   footer   pinned under the scrolling body
//   onClose  leave out for a box that must be answered (Order sent)
//   labelledBy  id of the title inside `children`, for a box with no header
const CounterModal = ({ open, onClose, header, footer, width = 560, children, initialFocusRef, labelledBy }) => {
  const ownTitleId = useId();
  const titleId = labelledBy ?? ownTitleId;
  const boxRef = useModal(open, onClose ?? (() => {}), initialFocusRef);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center p-4">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        disabled={!onClose}
        className="absolute inset-0 cursor-default bg-ink/50"
      />
      <section
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ maxWidth: width }}
        className="relative flex max-h-[calc(100svh-32px)] w-full flex-col rounded-[24px] bg-cream-light shadow-[0_24px_48px_rgba(21,19,18,0.25)]"
      >
        {header && (
          <header className="flex items-center gap-3 px-5 pt-5 sm:px-6">
            <div id={titleId} className="min-w-0 flex-1">
              {header}
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="grid size-10 shrink-0 place-items-center rounded-full border-[1.5px] border-ink outline-none hover:bg-sand focus-visible:ring-2 focus-visible:ring-tomato"
              >
                <img src={closeIcon} alt="" width="18" height="18" />
              </button>
            )}
          </header>
        )}
        <div
          id={header || labelledBy ? undefined : titleId}
          className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4 sm:px-6"
        >
          {children}
        </div>
        {footer && <footer className="border-t border-sand px-5 py-4 sm:px-6">{footer}</footer>}
      </section>
    </div>
  );
};

export default CounterModal;
