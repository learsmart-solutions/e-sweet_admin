import React, { useEffect, useMemo, useState } from "react";
import PageHeader from "../../components/PageHeader";
import EmptyState from "../../components/EmptyState";
import { buttonStyles } from "../../components/buttonStyles";
import StatusPill from "../../components/ui/StatusPill";
import SummaryTile from "../../components/ui/SummaryTile";
import useRequest from "../../hooks/useRequest";
import { fetchDailyReport, fetchMenu, fetchOrders, fetchRiders } from "../../lib/api";
import { formatDay, formatNaira, formatWaiting } from "../../lib/format";
import { Link } from "../../lib/router";
import wifiOffIcon from "../../assets/icons/wifi-off.svg";
import {
  ATTENTION_LIMIT,
  KITCHEN_FACTS,
  driverSummary,
  menuSummary,
  needsAttention,
  todaySummary,
} from "./overviewRules";

// Part 11 · Overview: the day at a glance for admins and attendants.
// Today's numbers, the orders waiting on staff, what's sold out, where the
// drivers are, and what customers are told about the kitchen. Each panel
// links to the page where the work is done. Not designed in Figma yet.

const linkStyle = "text-sm font-bold text-tomato underline-offset-4 hover:underline";

const Panel = ({ id, title, dot, count, link, children }) => (
  <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3 rounded-[24px] bg-sand/50 p-4">
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1">
      {dot && <span aria-hidden="true" className={`size-2.5 rounded-full ${dot}`} />}
      <h2 id={id} className="font-display text-lg font-extrabold whitespace-nowrap">
        {title}
      </h2>
      {count !== undefined && (
        <span className="rounded-full bg-ink px-[9px] py-0.5 text-xs font-bold text-cream-light">{count}</span>
      )}
      {link && (
        <Link to={link.to} className={`ml-auto whitespace-nowrap ${linkStyle}`}>
          {link.label}
        </Link>
      )}
    </div>
    {children}
  </section>
);

const Skeleton = ({ rows = 3 }) => (
  <div role="status" aria-label="Loading" className="flex flex-col gap-2.5">
    {Array.from({ length: rows }, (_, index) => (
      <span key={index} className="h-14 animate-pulse rounded-2xl bg-cream-light" />
    ))}
  </div>
);

const PanelProblem = ({ status, onRetry }) => (
  <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-cream-light px-4 py-3.5 text-sm">
    <span className="flex-1 text-muted">
      {status === "offline" ? "No internet. This part can't load." : "Couldn't load this part."}
    </span>
    <button type="button" onClick={onRetry} className="font-bold text-tomato underline-offset-4 hover:underline">
      Try again
    </button>
  </div>
);

const AttentionRow = ({ item, now }) => {
  const { order, task, since, to } = item;
  const waiting = formatWaiting(since, now);
  return (
    <li>
      <Link
        to={to}
        className="flex gap-x-3 gap-y-1.5 rounded-2xl bg-cream-light px-4 py-3 transition max-sm:flex-col sm:items-center hover:bg-cream focus-visible:outline-2 focus-visible:outline-ink"
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-display text-base font-extrabold whitespace-nowrap">{order.code}</span>
            <StatusPill status={order.status} />
          </span>
          <span className="mt-0.5 block truncate text-xs text-muted">
            {order.customer.name} · {order.type === "delivery" ? "Delivery" : "Pickup"}
            {order.walkIn ? " · Walk-in" : ""}
          </span>
        </span>
        <span className="flex shrink-0 gap-x-2 gap-y-0.5 max-sm:flex-wrap max-sm:items-baseline sm:flex-col sm:items-end sm:text-right">
          <span className="text-sm font-bold">{task}</span>
          <span className="text-xs text-muted">{waiting === "Just now" ? "just now" : `${waiting} waiting`}</span>
        </span>
      </Link>
    </li>
  );
};

const AllClear = () => (
  <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-cream-light px-4 py-8 text-center">
    <p className="font-display text-lg font-extrabold">All caught up</p>
    <p className="text-sm text-muted">No orders are waiting on you right now.</p>
  </div>
);

const SoldOutList = ({ title, names }) => (
  <div className="flex flex-col gap-1.5">
    <p className="text-xs font-bold tracking-[0.06em] text-muted uppercase">{title}</p>
    <ul className="flex flex-wrap gap-1.5">
      {names.map((name) => (
        <li key={name} className="rounded-full bg-ink px-2.5 py-1 text-xs font-bold text-cream-light">
          {name}
        </li>
      ))}
    </ul>
  </div>
);

const MenuPanel = ({ menu }) => {
  const summary = useMemo(() => (menu.data ? menuSummary(menu.data) : null), [menu.data]);
  const soldOut = summary ? summary.soldOutDishes.length + summary.soldOutOptions.length : 0;
  return (
    <Panel id="overview-menu" title="Menu" dot="bg-tomato" link={{ to: "/menu", label: "Menu and stock →" }}>
      {!menu.data && menu.status === "loading" && <Skeleton rows={2} />}
      {!menu.data && (menu.status === "offline" || menu.status === "error") && (
        <PanelProblem status={menu.status} onRetry={menu.reload} />
      )}
      {summary && (
        <div className="flex flex-col gap-3 rounded-2xl bg-cream-light p-4">
          <p className="text-sm">
            <span className="font-display text-2xl font-extrabold">{summary.onSale}</span>
            <span className="text-muted"> of {summary.listed} dishes on sale</span>
          </p>
          {soldOut === 0 ? (
            <p className="text-sm text-muted">Nothing is sold out.</p>
          ) : (
            <>
              {summary.soldOutDishes.length > 0 && (
                <SoldOutList title="Sold-out dishes" names={summary.soldOutDishes} />
              )}
              {summary.soldOutOptions.length > 0 && (
                <SoldOutList title="Sold-out proteins and extras" names={summary.soldOutOptions} />
              )}
            </>
          )}
        </div>
      )}
    </Panel>
  );
};

const DriversPanel = ({ riders }) => {
  const summary = useMemo(() => (riders.data ? driverSummary(riders.data) : null), [riders.data]);
  const rows = summary
    ? [
        { status: "Available", value: summary.available },
        { status: "On the way", value: summary.onTheWay },
        { status: "Offline", value: summary.offline },
      ]
    : [];
  return (
    <Panel id="overview-drivers" title="Drivers" dot="bg-sky" link={{ to: "/orders", label: "Dispatch map →" }}>
      {!riders.data && riders.status === "loading" && <Skeleton rows={2} />}
      {!riders.data && (riders.status === "offline" || riders.status === "error") && (
        <PanelProblem status={riders.status} onRetry={riders.reload} />
      )}
      {summary && (
        <div className="flex flex-col gap-2 rounded-2xl bg-cream-light p-4">
          <ul className="flex flex-col gap-2">
            {rows.map((row) => (
              <li key={row.status} className="flex items-center justify-between gap-3">
                <StatusPill status={row.status} />
                <span className="font-display text-lg font-extrabold">{row.value}</span>
              </li>
            ))}
          </ul>
          <p className="border-t border-sand pt-2 text-xs text-muted">
            {summary.deliveredToday} {summary.deliveredToday === 1 ? "delivery" : "deliveries"} completed today
          </p>
        </div>
      )}
    </Panel>
  );
};

const KitchenCard = () => (
  <section aria-labelledby="overview-kitchen" className="flex flex-col gap-4 rounded-[24px] bg-ink p-5 text-cream-light">
    <div className="flex flex-col gap-0.5">
      <h2 id="overview-kitchen" className="font-display text-lg font-extrabold">
        The kitchen
      </h2>
      <p className="text-xs text-cream-light/70">What customers see on the e'sweet site</p>
    </div>
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
      {KITCHEN_FACTS.map((fact) => (
        <div key={fact.label} className="flex flex-col gap-0.5">
          <dt className="order-2 text-xs leading-4 text-cream-light/70">{fact.label}</dt>
          <dd className="order-1 font-display text-2xl font-extrabold text-gold">{fact.value}</dd>
        </div>
      ))}
    </dl>
  </section>
);

const OverviewPage = ({ session }) => {
  const orders = useRequest(fetchOrders);
  const menu = useRequest(fetchMenu);
  const riders = useRequest(fetchRiders);
  const [now, setNow] = useState(() => Date.now());
  const isAdmin = session.role === "admin";
  // Today's paid orders and money, from the owner's daily report (admins only).
  const report = useRequest(() => (isAdmin ? fetchDailyReport() : Promise.resolve(null)), [isAdmin]);

  // Waiting times tick over without a refetch.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const summary = useMemo(() => (orders.data ? todaySummary(orders.data, now) : null), [orders.data, now]);
  const attention = useMemo(() => (orders.data ? needsAttention(orders.data) : []), [orders.data]);
  const day = formatDay(new Date(now).toISOString());
  const firstName = session.name?.split(" ")[0];

  if (!orders.data && (orders.status === "offline" || orders.status === "error")) {
    return (
      <div className="flex flex-col gap-8">
        <PageHeader title="Overview" subtitle={day} />
        <div className="grid place-items-center pt-16">
          <EmptyState
            icon={wifiOffIcon}
            title={orders.status === "offline" ? "No internet connection" : "Couldn't load today's orders"}
            action={
              <button type="button" onClick={orders.reload} className={buttonStyles.ink}>
                Try again
              </button>
            }
          >
            The overview needs the internet to show today's orders. Check the Wi‑Fi and try again.
          </EmptyState>
        </div>
      </div>
    );
  }

  // Admins: the day's paid orders and revenue from the daily report.
  // Everyone else: orders on the board now (the board has no prices).
  const fulfilment = (type) => report.data?.byFulfilment.find((row) => row.fulfilmentType === type)?.count ?? 0;
  const reportTiles = report.data
    ? [
        {
          label: "Orders today",
          value: report.data.orders,
          compare: `${fulfilment("delivery")} delivery · ${fulfilment("pickup")} pickup`,
        },
        {
          label: "Sales today",
          value: formatNaira(report.data.revenue),
          compare: report.data.refunds.count
            ? `${formatNaira(report.data.refunds.total)} to refund (${report.data.refunds.count})`
            : report.data.orders
              ? `${formatNaira(Math.round(report.data.revenue / report.data.orders))} per order`
              : undefined,
        },
      ]
    : [
        { label: "Orders today", value: "–", compare: report.status === "loading" ? "Loading…" : "Couldn't load" },
        { label: "Sales today", value: "–" },
      ];
  const tiles = summary
    ? [
        ...(isAdmin
          ? reportTiles
          : [
              {
                label: "Orders in progress",
                value: summary.orders,
                compare: `${summary.delivery} delivery · ${summary.pickup} pickup`,
              },
            ]),
        { label: "To send to kitchen", value: summary.toSend },
        { label: "In the kitchen", value: summary.inKitchen },
        {
          label: "Ready to go",
          value: summary.ready,
          compare: summary.onTheWay ? `${summary.onTheWay} on the way` : undefined,
        },
      ]
    : [];

  return (
    <div className="flex flex-col gap-5 xl:gap-6">
      <PageHeader
        title="Overview"
        subtitle={`${day}${firstName ? ` · Welcome back, ${firstName}` : ""}`}
        actions={
          <Link to="/counter" className={`${buttonStyles.red} max-sm:w-full`}>
            + New walk-in order
          </Link>
        }
      />

      <div
        aria-busy={!summary || undefined}
        className={`grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 ${isAdmin ? "xl:grid-cols-5" : "xl:grid-cols-4"}`}
      >
        {summary
          ? tiles.map((tile, index) => (
              <div key={tile.label} className={index === 0 && tiles.length % 2 === 1 ? "sm:max-md:col-span-2" : undefined}>
                <SummaryTile {...tile} />
              </div>
            ))
          : Array.from({ length: isAdmin ? 5 : 4 }, (_, index) => (
              <span key={index} aria-hidden="true" className="h-[118px] animate-pulse rounded-[20px] bg-cream-light" />
            ))}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] xl:gap-6 min-[1400px]:grid-cols-[minmax(0,1fr)_380px]">
        <Panel
          id="overview-attention"
          title="Needs you now"
          dot="bg-sun"
          count={summary ? attention.length : "–"}
          link={{ to: "/orders", label: "Live orders →" }}
        >
          {!summary ? (
            <Skeleton rows={4} />
          ) : attention.length === 0 ? (
            <AllClear />
          ) : (
            <>
              <ul className="flex flex-col gap-2.5">
                {attention.slice(0, ATTENTION_LIMIT).map((item) => (
                  <AttentionRow key={item.order.id} item={item} now={now} />
                ))}
              </ul>
              {attention.length > ATTENTION_LIMIT && (
                <Link to="/orders" className={`px-1 ${linkStyle}`}>
                  See all {attention.length} on Live orders →
                </Link>
              )}
            </>
          )}
        </Panel>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:max-lg:grid-cols-2">
          <MenuPanel menu={menu} />
          <DriversPanel riders={riders} />
          <div className="md:max-lg:col-span-2">
            <KitchenCard />
          </div>
        </div>
      </div>
    </div>
  );
};

export default OverviewPage;
