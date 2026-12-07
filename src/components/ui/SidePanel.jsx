import React, { useId } from "react";
import useModal from "../../hooks/useModal";
import closeIcon from "../../assets/icons/close.svg";

// The right-hand panel from Figma's "Order detail drawer" (446:11010),
// "Edit dish panel" (450:12806) and "Customer drawer" (459:15096). It
// gives you the frame (title, close button, scrolling body, footer
// buttons); the page fills in the rest.
//
//   <SidePanel
//     open={Boolean(order)}
//     onClose={() => setOrder(null)}
//     title={order.code}
//     badges={<StatusPill status="Pending" />}
//     subtitle="Delivery · ordered 12:01 · Friday 21 Nov"
//     footer={<button className={buttonStyles.ink}>Send to kitchen</button>}
//   >
//     …details…
//   </SidePanel>
//
// `width` is 480 for orders and customers, 520 for dish forms.
// `leading` goes before the title (the customer's initial); with it, the
// subtitle sits under the title instead of on its own row.
// Use <PanelSection> and <PanelLabel> inside for Figma's cream boxes and
// small "ITEMS" headings.
const SidePanel = ({
  open,
  onClose,
  title,
  badges,
  subtitle,
  footer,
  leading,
  width = 480,
  children,
}) => {
  const titleId = useId();
  const panelRef = useModal(open, onClose);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Close panel"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-ink/40"
      />
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        style={{ width }}
        className="relative flex h-full max-w-full flex-col bg-cream-light shadow-[-8px_0_32px_rgba(0,0,0,0.2)] outline-none"
      >
        <header className="flex flex-col gap-4 px-6 pt-6">
          <div className="flex items-center gap-2.5">
            {leading}
            <div className={`flex min-w-0 flex-col gap-0.5 ${leading ? "flex-1" : ""}`}>
              <h2 id={titleId} className="min-w-0 truncate font-display text-[28px] font-extrabold">
                {title}
              </h2>
              {leading && subtitle && <p className="text-sm text-muted">{subtitle}</p>}
            </div>
            {badges}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="ml-auto grid size-9 shrink-0 place-items-center rounded-full border-[1.5px] border-ink outline-none hover:bg-sand focus-visible:ring-2 focus-visible:ring-tomato"
            >
              <img src={closeIcon} alt="" width="18" height="18" />
            </button>
          </div>
          {!leading && subtitle && <p className="text-sm text-muted">{subtitle}</p>}
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-4">
          {children}
        </div>
        {footer && <footer className="flex flex-col gap-2 px-6 pb-6">{footer}</footer>}
      </section>
    </div>
  );
};

// Cream box inside a panel (customer details, totals).
export const PanelSection = ({ children, className = "" }) => (
  <div className={`flex flex-col gap-2 rounded-2xl bg-cream p-3.5 ${className}`}>
    {children}
  </div>
);

// Small grey heading ("ITEMS", "TIMELINE").
export const PanelLabel = ({ children }) => (
  <h3 className="text-[11px] font-bold tracking-[0.06em] text-muted uppercase">
    {children}
  </h3>
);

export default SidePanel;
