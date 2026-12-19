import React from "react";

// Figma "Where the money comes from": revenue by menu category (one bar
// each) and by how customers paid (one stacked bar with a legend).

const CATEGORY_STYLE = {
  "Rice & Pasta": { label: "Rice & pasta", bar: "bg-tomato" },
  Grills: { label: "Grills", bar: "bg-sun" },
  "Swallow & Soup": { label: "Swallow & soup", bar: "bg-leaf" },
  Sides: { label: "Sides", bar: "bg-sky" },
  Drinks: { label: "Drinks", bar: "bg-ink" },
};
const PAYMENT_BAR = { online: "bg-leaf", cash: "bg-sun", transfer: "bg-sky", pos: "bg-ink" };

const Heading = ({ children }) => (
  <h3 className="text-[11px] font-bold tracking-[0.06em] text-muted uppercase">{children}</h3>
);

const MoneyBreakdown = ({ report }) => (
  <section aria-labelledby="money-sources" className="flex min-w-0 flex-col gap-4 rounded-[20px] bg-cream-light p-[18px]">
    <h2 id="money-sources" className="font-display text-lg font-extrabold">
      Where the money comes from
    </h2>

    <div className="flex flex-col gap-3">
      <Heading>By category</Heading>
      <ul className="flex flex-col gap-2.5">
        {report.categories.map((category) => {
          const style = CATEGORY_STYLE[category.name] ?? { label: category.name, bar: "bg-ink" };
          return (
            <li key={category.name} className="flex items-center gap-3 text-sm">
              <span className="w-[110px] shrink-0 font-semibold">{style.label}</span>
              <span aria-hidden="true" className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-cream">
                <span className={`block h-full rounded-full ${style.bar}`} style={{ width: `${category.share}%` }} />
              </span>
              <span className="w-10 shrink-0 text-right font-bold">{category.share}%</span>
            </li>
          );
        })}
      </ul>
    </div>

    <div className="flex flex-col gap-3">
      <Heading>By payment method</Heading>
      <div aria-hidden="true" className="flex h-3.5 overflow-hidden rounded-full bg-cream">
        {report.payments.map((payment) => (
          <span key={payment.method} className={PAYMENT_BAR[payment.method]} style={{ width: `${payment.share}%` }} />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
        {report.payments.filter((payment) => payment.share > 0).map((payment) => (
          <li key={payment.method} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`size-2.5 rounded-sm ${PAYMENT_BAR[payment.method]}`} />
            <span className="text-muted">{payment.label}</span>
            <span className="font-bold">{payment.share}%</span>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

export default MoneyBreakdown;
