import React from "react";
import SidePanel, { PanelLabel, PanelSection } from "../../components/ui/SidePanel";
import { buttonStyles } from "../../components/buttonStyles";
import useRequest from "../../hooks/useRequest";
import { fetchCustomerDetail } from "../../lib/customersApi";
import { formatNaira } from "../../lib/format";
import starIcon from "../../assets/icons/star.svg";
import whatsappIcon from "../../assets/icons/whatsapp.svg";
import { historyDateText, initialOf, maskPhone, sinceText } from "./customerRules";

// Figma "Customer drawer" (459:15096). Opens from a row in the customer
// list. `customer` is that row, so the name and totals show straight away
// while the rest loads.

const Stat = ({ value, label }) => (
  <div className="flex min-w-0 flex-col gap-0.5 rounded-2xl bg-cream px-3 py-3">
    <span className="truncate font-display text-base font-extrabold sm:text-xl">{value}</span>
    <span className="text-[13px] text-muted">{label}</span>
  </div>
);

const Avatar = ({ name }) => (
  <span
    aria-hidden="true"
    className="grid size-14 shrink-0 place-items-center rounded-full bg-tomato font-display text-2xl font-extrabold text-cream-light"
  >
    {initialOf(name)}
  </span>
);

const LoadingDetail = () => (
  <div role="status" aria-label="Loading customer" className="flex flex-col gap-3">
    <span className="h-12 animate-pulse rounded-2xl bg-cream" />
    {Array.from({ length: 4 }, (_, index) => (
      <span key={index} className="h-9 animate-pulse rounded-xl bg-cream" />
    ))}
  </div>
);

const CustomerPanel = ({ customer, onClose }) => {
  const detail = useRequest(() => fetchCustomerDetail(customer.id), [customer.id]);
  const data = detail.data;

  let body;
  if (detail.status === "loading") {
    body = <LoadingDetail />;
  } else if (detail.status === "offline" || detail.status === "error") {
    body = (
      <PanelSection className="items-start">
        <p className="text-sm font-semibold">
          {detail.status === "offline"
            ? "You're offline. Order history will show when you're back online."
            : "Couldn't load this customer's orders."}
        </p>
        <button type="button" onClick={detail.reload} className={`${buttonStyles.ghost} py-2.5`}>
          Try again
        </button>
      </PanelSection>
    );
  } else {
    body = (
      <>
        {data.favourite && (
          <div className="flex items-center gap-2.5 rounded-2xl bg-sun/35 px-3.5 py-3">
            <img src={starIcon} alt="" width="18" height="18" className="brightness-0" />
            <p className="text-sm font-bold">
              Favourite dish: {data.favourite.dish} ({data.favourite.count}×)
            </p>
          </div>
        )}

        <section aria-labelledby="history-title" className="flex flex-col gap-1">
          <PanelLabel>
            <span id="history-title">Order history</span>
          </PanelLabel>
          {data.history.length ? (
            <ul className="flex flex-col">
              {data.history.map((order) => (
                <li
                  key={order.code}
                  className="flex min-h-[38px] items-center gap-2.5 border-b border-sand px-3 py-2 text-sm last:border-b-0"
                >
                  <span className="shrink-0 font-bold">{order.code}</span>
                  <span className="min-w-0 flex-1 truncate text-muted">
                    {historyDateText(order.date)} · {order.summary}
                  </span>
                  <span className="shrink-0 font-bold">{formatNaira(order.total)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-2 text-sm text-muted">No orders yet.</p>
          )}
        </section>

        {data.note && (
          <PanelSection>
            <h3 className="text-sm font-bold">Saved note</h3>
            <p className="text-sm">{data.note}</p>
          </PanelSection>
        )}
      </>
    );
  }

  return (
    <SidePanel
      open
      onClose={onClose}
      title={customer.name}
      leading={<Avatar name={customer.name} />}
      subtitle={`${maskPhone(customer.phone)} · ${sinceText(customer)}`}
      footer={
        <>
          {data ? (
            <a
              href={data.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`${buttonStyles.ink} bg-leaf hover:bg-leaf hover:brightness-110`}
            >
              <img src={whatsappIcon} alt="" width="20" height="20" className="brightness-0 invert" />
              Message on WhatsApp
            </a>
          ) : (
            <button type="button" disabled className={`${buttonStyles.ink} bg-leaf`}>
              <img src={whatsappIcon} alt="" width="20" height="20" className="brightness-0 invert" />
              Message on WhatsApp
            </button>
          )}
          {/* TODO(backend): the stand-in link is wa.me/234…, so the full
              number is in the page. The real app opens the chat through the
              server (see customersApi) so the number never reaches the
              browser; then this line can say so. */}
          <p className="text-center text-xs text-muted">
            The phone number is partly hidden on screen. The button opens the chat in WhatsApp.
          </p>
        </>
      }
    >
      <div className="grid grid-cols-3 gap-2.5">
        <Stat value={customer.orders} label="Orders" />
        <Stat value={formatNaira(customer.spent)} label="Total spent" />
        <Stat value={data ? data.referred : "–"} label="Friends referred" />
      </div>
      {body}
    </SidePanel>
  );
};

export default CustomerPanel;
