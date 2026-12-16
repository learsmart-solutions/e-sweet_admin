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

  // The box is capped at the screen's height so its body scrolls and the
  // footer (Print, Pay) stays in view. The cap is in vh first: a browser
  // without svh (iPad Safari before iOS 15.4, older Android Chrome) would
  // otherwise drop it, and a long receipt pushed Print off the screen. If
  // the box is still taller than the screen, the backdrop scrolls instead
  // (m-auto centres the box when it fits and lets it start at the top when
  // it doesn't), so every button can be reached.
  return (
    <div className="fixed inset-0 z-[60] grid overflow-y-auto overscroll-contain p-4">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        disabled={!onClose}
        className="fixed inset-0 cursor-default bg-ink/50"
      />
      <section
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ maxWidth: width }}
        className="relative m-auto flex max-h-[calc(100vh-32px)] w-full flex-col rounded-[24px] bg-cream-light shadow-[0_24px_48px_rgba(21,19,18,0.25)] supports-[height:100svh]:max-h-[calc(100svh-32px)]"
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
