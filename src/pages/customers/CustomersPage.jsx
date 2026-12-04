import React, { useCallback, useMemo, useState } from "react";
import PageHeader from "../../components/PageHeader";
import EmptyState from "../../components/EmptyState";
import DataTable from "../../components/ui/DataTable";
import Toast from "../../components/ui/Toast";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { buttonStyles } from "../../components/buttonStyles";
import useRequest from "../../hooks/useRequest";
import { fetchAutomations, fetchCustomerList, setAutomationOn } from "../../lib/customersApi";
import { OfflineError } from "../../lib/request";
import { formatNaira } from "../../lib/format";
import searchIcon from "../../assets/icons/search.svg";
import CustomerPanel from "./CustomerPanel";
import AutomationCard from "./AutomationCard";
import AutomationDialog from "./AutomationDialog";
import {
  SEGMENTS,
  filterCustomers,
  lapsedCount,
  lastOrderText,
  maskPhone,
  segmentCounts,
  summaryText,
  tagFor,
  timingLabel,
} from "./customerRules";

// Figma "Admin · Customers" (459:14815): the customer list with segment
// chips and search, a drawer per customer (459:15016), and the automated
// messages beside the list (459:15149). Admins only (see sections.js).

const count = new Intl.NumberFormat("en-NG");

const Chip = ({ selected, onClick, children }) => (
  <button
    type="button"
    aria-pressed={selected}
    onClick={onClick}
    className={`inline-flex h-9 items-center rounded-full px-3.5 text-sm font-bold whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-tomato focus-visible:ring-offset-2 ${
      selected ? "bg-ink text-cream-light" : "border border-ink/15 bg-cream-light hover:bg-white"
    }`}
  >
    {children}
  </button>
);

const COLUMNS = [
  {
    key: "name",
    label: "Customer",
    render: (customer) => {
      const tag = tagFor(customer);
      return tag ? `${customer.name} · ${tag}` : customer.name;
    },
  },
  { key: "phone", label: "Phone", width: 140, render: (customer) => maskPhone(customer.phone) },
  { key: "orders", label: "Orders", width: 110 },
  { key: "spent", label: "Spent", width: 130, render: (customer) => formatNaira(customer.spent) },
  {
    key: "lastOrder",
    label: "Last order",
    width: 120,
    align: "right",
    render: (customer) => lastOrderText(customer.lastOrder),
  },
];

const LoadingRows = () => (
  <div role="status" aria-label="Loading customers" className="flex flex-col overflow-hidden rounded-2xl">
    <div className="h-10 bg-cream" />
    {Array.from({ length: 6 }, (_, index) => (
      <div key={index} className="flex h-14 items-center border-b border-sand bg-cream-light px-4">
        <span className="h-3.5 w-44 animate-pulse rounded-full bg-sand" />
      </div>
    ))}
  </div>
);

const ProblemState = ({ status, what, onRetry }) => (
  <div className="grid place-items-center rounded-2xl bg-cream-light px-4 py-12">
    <EmptyState
      title={status === "offline" ? "You're offline" : `Couldn't load ${what}`}
      action={
        <button type="button" onClick={onRetry} className={buttonStyles.ink}>
          Try again
        </button>
      }
    >
      {status === "offline"
        ? "Check the internet connection, then try again."
        : "Something went wrong on our side. Try again in a moment."}
    </EmptyState>
  </div>
);

// The automated messages, with switches that answer at once while the
// change saves. `saved` holds what came back from the server since the
// list loaded (customersApi doesn't refresh other pages, so we keep it).
const useAutomations = (say) => {
  const request = useRequest(fetchAutomations);
  const [saved, setSaved] = useState({});
  const [pending, setPending] = useState({});

  const list = useMemo(
    () =>
      (request.data ?? []).map((automation) => {
        const latest = saved[automation.id] ?? automation;
        return automation.id in pending ? { ...latest, on: pending[automation.id] } : latest;
      }),
    [request.data, saved, pending],
  );

  const keep = useCallback((automation) => {
    setSaved((current) => ({ ...current, [automation.id]: automation }));
  }, []);

  const toggle = async (automation, on) => {
    setPending((current) => ({ ...current, [automation.id]: on }));
    try {
      keep(await setAutomationOn(automation.id, on));
      say(on ? `“${automation.name}” is on` : `“${automation.name}” is off · nothing will send`);
    } catch (error) {
      say(
        error instanceof OfflineError
          ? `Couldn't turn “${automation.name}” ${on ? "on" : "off"}. Check your connection.`
          : `Couldn't turn “${automation.name}” ${on ? "on" : "off"}. Try again.`,
        "error",
      );
    } finally {
      setPending((current) => {
        const next = { ...current };
        delete next[automation.id];
        return next;
      });
    }
  };

  return { ...request, list, pending, toggle, keep };
};

// Turning on a message that goes out to a group of customers at once
// ("We miss you") asks first, with how many will get it. Turning one off,
// or on for messages that follow each order, happens at once.
const sendsToGroup = (automation) => automation.audience === "lapsed";

const TurnOnDialog = ({ automation, customers, onConfirm, onCancel }) => {
  const count = customers ? lapsedCount(customers, automation.timing) : null;
  const who = count === null ? "customers" : `${count} ${count === 1 ? "customer" : "customers"}`;
  const channel = automation.channel === "sms" ? "SMS" : "WhatsApp";
  return (
    <ConfirmDialog
      open
      title={`Send “${automation.name}” to ${who} who haven’t ordered lately?`}
      confirmLabel="Turn on"
      cancelLabel="Cancel"
      note="You can turn it off any time."
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      {`They get it on ${channel}, ${timingLabel(automation).toLowerCase()}. ${automation.note}`.trim()}
    </ConfirmDialog>
  );
};

const AutomationsColumn = ({ automations, onToggle, onEdit }) => {
  let body;
  if (automations.status === "loading") {
    body = (
      <div role="status" aria-label="Loading automated messages" className="flex flex-col gap-2.5">
        {Array.from({ length: 4 }, (_, index) => (
          <span key={index} className="h-[89px] animate-pulse rounded-2xl bg-cream-light" />
        ))}
      </div>
    );
  } else if (automations.status === "offline" || automations.status === "error") {
    body = (
      <ProblemState status={automations.status} what="automated messages" onRetry={automations.reload} />
    );
  } else {
    body = (
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-2.5 md:max-[1399px]:grid-cols-2">
        {automations.list.map((automation) => (
          <AutomationCard
            key={automation.id}
            automation={automation}
            busy={automation.id in automations.pending}
            onToggle={(on) => onToggle(automation, on)}
            onEdit={() => onEdit(automation)}
          />
        ))}
      </ul>
    );
  }

  return (
    <section aria-labelledby="automations-title" className="flex flex-col gap-3">
      <div>
        <h2 id="automations-title" className="font-display text-xl font-extrabold">
          Automated engagement
        </h2>
        <p className="text-[13px] text-muted">Messages that send themselves on WhatsApp or SMS.</p>
      </div>
      {body}
    </section>
  );
};

const CustomersPage = () => {
  const customers = useRequest(fetchCustomerList);
  const all = useMemo(() => customers.data ?? [], [customers.data]);
  const [segment, setSegment] = useState("all");
  const [query, setQuery] = useState("");
  const [openCustomer, setOpenCustomer] = useState(null);
  const [editing, setEditing] = useState(null);
  const [turningOn, setTurningOn] = useState(null);
  const [toast, setToast] = useState(null);
  const clearToast = useCallback(() => setToast(null), []);
  const say = useCallback((message, tone = "success") => setToast({ id: Date.now(), message, tone }), []);
  const automations = useAutomations(say);

  const counts = useMemo(() => segmentCounts(all), [all]);
  const shown = useMemo(() => filterCustomers(all, { segment, query }), [all, segment, query]);
  const searching = query.trim().length > 0;

  const toggleAutomation = (automation, on) => {
    if (on && sendsToGroup(automation)) setTurningOn(automation);
    else automations.toggle(automation, on);
  };

  const showEveryone = () => {
    setQuery("");
    setSegment("all");
  };

  let list;
  if (customers.status === "loading") {
    list = <LoadingRows />;
  } else if (customers.status === "offline" || customers.status === "error") {
    list = <ProblemState status={customers.status} what="customers" onRetry={customers.reload} />;
  } else {
    list = (
      <div className="overflow-x-auto rounded-2xl">
        <div className="min-w-[760px]">
          <DataTable
            label="Customers"
            columns={COLUMNS}
            rows={shown}
            onRowClick={setOpenCustomer}
            empty={
              <div className="grid place-items-center bg-cream-light px-4 py-12">
                <EmptyState
                  icon={searchIcon}
                  title={searching ? `No customers match “${query.trim()}”` : "No customers here yet"}
                  action={
                    searching || segment !== "all" ? (
                      <button type="button" onClick={showEveryone} className={buttonStyles.ghost}>
                        Show all customers
                      </button>
                    ) : null
                  }
                >
                  {searching
                    ? "Check the spelling, or search by the last 4 digits of their phone number."
                    : "Customers show here after their first order."}
                </EmptyState>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Customers"
        subtitle={customers.data ? summaryText(all) : "Loading…"}
        search={{ placeholder: "Search name or phone", value: query, onChange: setQuery }}
      />

      <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
        {SEGMENTS.map((option) => (
          <Chip key={option.id} selected={segment === option.id} onClick={() => setSegment(option.id)}>
            {option.label} {customers.data ? count.format(counts[option.id]) : ""}
          </Chip>
        ))}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 min-[1400px]:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">{list}</div>
        <AutomationsColumn
          automations={automations}
          onToggle={toggleAutomation}
          onEdit={setEditing}
        />
      </div>

      {turningOn && (
        <TurnOnDialog
          automation={turningOn}
          customers={customers.data ? all : null}
          onCancel={() => setTurningOn(null)}
          onConfirm={() => {
            setTurningOn(null);
            automations.toggle(turningOn, true);
          }}
        />
      )}

      {openCustomer && (
        <CustomerPanel
          key={openCustomer.id}
          customer={openCustomer}
          onClose={() => setOpenCustomer(null)}
        />
      )}

      {editing && (
        <AutomationDialog
          key={editing.id}
          automation={editing}
          customers={all}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            automations.keep(saved);
            setEditing(null);
            say(`Saved “${saved.name}”${saved.on ? "" : " · it's off"}`);
          }}
        />
      )}

      <Toast toast={toast} onDone={clearToast} />
    </div>
  );
};

export default CustomersPage;
