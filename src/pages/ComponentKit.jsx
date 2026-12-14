import React, { useState } from "react";
import PageHeader from "../components/PageHeader";
import { buttonStyles } from "../components/buttonStyles";
import StatusPill from "../components/ui/StatusPill";
import { STATUSES } from "../components/ui/statusStyles";
import SummaryTile from "../components/ui/SummaryTile";
import DataTable from "../components/ui/DataTable";
import OrderCard from "../components/ui/OrderCard";
import DishRow from "../components/ui/DishRow";
import CounterDishTile from "../components/ui/CounterDishTile";
import SidePanel, { PanelLabel, PanelSection } from "../components/ui/SidePanel";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import useRequest from "../hooks/useRequest";
import {
  fetchCustomers,
  fetchSampleMenu as fetchMenu,
  fetchSampleOrders as fetchOrders,
  setSampleDishStock as setDishStock,
  updateSampleOrderStatus as updateOrderStatus,
} from "../lib/api";
import { formatClock, formatDay, formatNaira } from "../lib/format";

// /kit: every shared component with the sample data, so we can check them
// against Figma and copy working examples. Not in the sidebar.

const Block = ({ title, figma, children }) => (
  <section className="flex flex-col gap-3">
    <h2 className="font-display text-lg font-extrabold">
      {title} <span className="text-xs font-normal text-muted">Figma {figma}</span>
    </h2>
    {children}
  </section>
);

const CANCEL_REASONS = ["Item sold out", "Kitchen closing", "Customer asked"];

const OrderPanel = ({ order, onClose, onCancel }) => (
  <SidePanel
    open={Boolean(order)}
    onClose={onClose}
    title={order?.code}
    badges={
      order && (
        <>
          {order.isNew && <StatusPill status="New" />}
          <StatusPill status={order.status} />
        </>
      )
    }
    subtitle={
      order &&
      `${order.type === "delivery" ? "Delivery" : "Pickup"} · ordered ${formatClock(
        order.placedAt,
      )} · ${formatDay(order.placedAt)}`
    }
    footer={
      <>
        <button type="button" className={buttonStyles.ink}>
          Send to kitchen
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="py-1.5 text-sm font-bold text-tomato hover:underline"
        >
          Cancel order
        </button>
      </>
    }
  >
    {order && (
      <>
        <PanelSection>
          <p className="font-bold">{order.customer.name}</p>
          <p className="text-sm text-muted">{order.customer.phone}</p>
          {order.address && <p className="text-sm font-semibold">{order.address}</p>}
        </PanelSection>
        <PanelLabel>Items</PanelLabel>
        <ul className="flex flex-col gap-2.5">
          {order.items.map((item) => (
            <li key={item.id} className="flex gap-2.5">
              <span className="font-display font-extrabold text-tomato">{item.qty}×</span>
              <span className="flex-1">
                <span className="block text-[15px] font-bold">{item.name}</span>
                {item.options && (
                  <span className="text-[13px] text-muted">{item.options}</span>
                )}
              </span>
              <span className="text-sm font-semibold">{formatNaira(item.price)}</span>
            </li>
          ))}
        </ul>
        <PanelSection>
          <p className="flex justify-between text-[15px] font-bold">
            Total · {order.payment}
            <span className="font-display text-lg font-extrabold">
              {formatNaira(order.total)}
            </span>
          </p>
        </PanelSection>
      </>
    )}
  </SidePanel>
);

const ComponentKit = () => {
  const orders = useRequest(fetchOrders);
  const menu = useRequest(fetchMenu);
  const customers = useRequest(fetchCustomers);
  const [ticket, setTicket] = useState({});
  const [openOrderId, setOpenOrderId] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState(CANCEL_REASONS[0]);
  const [busy, setBusy] = useState(false);

  const openOrder = orders.data?.find((order) => order.id === openOrderId) ?? null;
  const loading = [orders, menu, customers].some((request) => request.status !== "ready");

  if (loading) {
    return (
      <div className="flex flex-col gap-8">
        <PageHeader title="Component kit" subtitle="Loading sample data…" />
      </div>
    );
  }

  const sampleOrders = orders.data.filter((order) =>
    ["ES-1051", "ES-1048", "ES-1046", "ES-1040"].includes(order.id),
  );

  const confirmCancel = async () => {
    setBusy(true);
    await updateOrderStatus(openOrder.id, "Cancelled");
    setBusy(false);
    setCancelling(false);
  };

  return (
    <div className="flex flex-col gap-10 pb-16">
      <PageHeader
        title="Component kit"
        subtitle="Shared components with sample data. Changes here (stock, cancelling) update the sample data until you reload."
      />

      <Block title="Status pill" figma="444:10572">
        <div className="flex flex-wrap gap-2">
          {STATUSES.map((status) => (
            <StatusPill key={status} status={status} />
          ))}
        </div>
      </Block>

      <Block title="Summary tile" figma="444:10767">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4">
          <SummaryTile label="Revenue" value={formatNaira(1284500)} change="12%" compare="vs previous 7 days" />
          <SummaryTile label="Orders" value="214" change="4%" trend="down" compare="vs previous 7 days" />
          <SummaryTile label="Pending now" value={String(orders.data.filter((o) => o.status === "Pending").length)} />
        </div>
      </Block>

      <Block title="Data table" figma="444:10781">
        <DataTable
          label="Customers"
          columns={[
            { key: "name", label: "Customer" },
            { key: "phone", label: "Phone" },
            { key: "orders", label: "Orders", width: 90 },
            { key: "lastOrder", label: "Last order" },
            { key: "spent", label: "Spent", align: "right", render: (row) => formatNaira(row.spent) },
          ]}
          rows={customers.data}
          onRowClick={() => {}}
        />
      </Block>

      <Block title="Order card" figma="444:10876">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] items-start gap-4">
          {sampleOrders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              state={order.isNew ? "new" : order.status === "Completed" ? "done" : "default"}
              actionLabel={
                order.status === "Pending"
                  ? order.type === "delivery"
                    ? "Mark ready for dispatch"
                    : "Mark ready for pickup"
                  : order.status === "Completed"
                    ? "Completed"
                    : undefined
              }
              onAction={() =>
                updateOrderStatus(
                  order.id,
                  order.type === "delivery" ? "Ready for dispatch" : "Ready for pickup",
                )
              }
              onAssignRider={
                order.status === "Ready for dispatch" && !order.riderId ? () => {} : undefined
              }
              onOpen={() => setOpenOrderId(order.id)}
            />
          ))}
        </div>
      </Block>

      <Block title="Table row · Dish" figma="449:12369">
        <div className="overflow-x-auto rounded-2xl">
          <div className="min-w-[780px]">
            {menu.data.slice(0, 8).map((dish) => (
              <DishRow
                key={dish.id}
                dish={dish}
                onStockChange={(inStock) =>
                  setDishStock(dish.id, inStock ? "in-stock" : "sold-out")
                }
                onMore={() => {}}
              />
            ))}
          </div>
        </div>
      </Block>

      <Block title="Counter dish tile" figma="697:17930">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3">
          {menu.data.slice(0, 6).map((dish) => (
            <CounterDishTile
              key={dish.id}
              dish={dish}
              qty={ticket[dish.id] ?? 0}
              onAdd={() =>
                setTicket((prev) => ({ ...prev, [dish.id]: (prev[dish.id] ?? 0) + 1 }))
              }
            />
          ))}
        </div>
      </Block>

      <Block title="Side panel and confirm dialog" figma="446:11010 · 446:11216">
        <p className="text-sm text-muted">
          Click an order code above (for example #ES-1051) to open the panel, then
          Cancel order for the dialog.
        </p>
      </Block>

      <OrderPanel
        order={openOrder}
        onClose={() => setOpenOrderId(null)}
        onCancel={() => setCancelling(true)}
      />
      <ConfirmDialog
        open={cancelling}
        title={`Cancel order ${openOrder?.code}?`}
        confirmLabel="Cancel order"
        cancelLabel="Keep order"
        busy={busy}
        note="Can't be undone. Who can cancel and how refunds work is still to be agreed."
        onConfirm={confirmCancel}
        onCancel={() => setCancelling(false)}
        extra={
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[13px] font-bold">Reason (sent to customer)</legend>
            <div className="flex flex-wrap gap-2">
              {CANCEL_REASONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={reason === option}
                  onClick={() => setReason(option)}
                  className={`rounded-full px-3 py-[7px] text-xs font-bold ${
                    reason === option
                      ? "bg-ink text-cream-light"
                      : "border border-ink/20 bg-cream-light"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </fieldset>
        }
      >
        {openOrder?.customer.name} will get a WhatsApp message that the order was
        cancelled.
        {openOrder?.payment === "Paid online"
          ? ` A refund of ${formatNaira(openOrder.total)} is needed because it was paid online.`
          : ""}
      </ConfirmDialog>
    </div>
  );
};

export default ComponentKit;
