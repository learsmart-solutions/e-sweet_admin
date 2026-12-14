import React, { useCallback, useId, useState } from "react";
import PageHeader from "../../components/PageHeader";
import EmptyState from "../../components/EmptyState";
import { buttonStyles } from "../../components/buttonStyles";
import Switch from "../../components/ui/Switch";
import Toast from "../../components/ui/Toast";
import useRequest from "../../hooks/useRequest";
import { ValidationError, fetchCounterTotals, fetchStoreSettings, saveStoreSettings } from "../../lib/api";
import { ApiError, OfflineError } from "../../lib/request";
import { formatNaira } from "../../lib/format";
import wifiOffIcon from "../../assets/icons/wifi-off.svg";

// Store settings (admins): pause new orders, the take-away pack and
// delivery fees, and the weekly opening hours, from GET/PATCH
// /api/admin/store. Customers see the change on the next menu load; the
// server prices every order with these fees. Also today's counter money
// (GET /api/counter/totals). No Figma frame yet: it reuses the dashboard's
// cards, switches and buttons.

const DAYS = [
  ["mon", "Monday"],
  ["tue", "Tuesday"],
  ["wed", "Wednesday"],
  ["thu", "Thursday"],
  ["fri", "Friday"],
  ["sat", "Saturday"],
  ["sun", "Sunday"],
];

const CHANNEL_LABELS = { cash: "Cash", bank_transfer: "Transfer", card: "POS card" };

const fieldClass = (invalid) =>
  `h-11 rounded-xl border-[1.5px] bg-cream px-3 text-[15px] outline-none focus:ring-2 focus:ring-tomato/30 disabled:opacity-50 ${
    invalid ? "border-tomato" : "border-ink"
  }`;

const Card = ({ title, children, footer }) => (
  <section className="flex flex-col gap-4 rounded-[20px] bg-cream-light p-5">
    <h2 className="font-display text-xl font-extrabold">{title}</h2>
    {children}
    {footer}
  </section>
);

// Form values from the settings: fees as text, hours as { open, from, to }.
const toForm = (settings) => ({
  packFee: String(settings.packFee),
  deliveryFee: String(settings.deliveryFee),
  hours: Object.fromEntries(
    DAYS.map(([day]) => {
      const hours = settings.hours[day];
      return [day, { open: Boolean(hours), from: hours?.open ?? "10:00", to: hours?.close ?? "21:00" }];
    }),
  ),
});

const feeError = (text) => {
  if (!/^\d+$/.test(text.trim())) return "Enter whole naira, like 200.";
  return null;
};

// "24:00" (midnight) is allowed as a closing time; the time input can't
// show it, so it's typed as 00:00 and sent as 24:00.
const closing = (time) => (time === "00:00" ? "24:00" : time);
const opening = (time) => (time === "24:00" ? "00:00" : time);

const hoursError = ({ open, from, to }) => {
  if (!open) return null;
  if (!from || !to) return "Set both times.";
  if (closing(to) <= from) return "Closing time must be after opening time.";
  return null;
};

const saveError = (error) =>
  error instanceof OfflineError
    ? "No internet. Nothing was saved; try again when you're back online."
    : error instanceof ValidationError || (error instanceof ApiError && error.status < 500)
      ? error.message
      : "Something went wrong. Nothing was saved; try again.";

const CounterMoney = () => {
  const totals = useRequest(() => fetchCounterTotals());
  return (
    <Card title="Counter money today">
      {totals.status === "loading" && !totals.data && <p className="text-sm text-muted">Loading…</p>}
      {!totals.data && (totals.status === "offline" || totals.status === "error") && (
        <p className="text-sm text-muted">
          Couldn’t load today’s counter money.{" "}
          <button type="button" onClick={totals.reload} className="font-bold text-tomato underline-offset-2 hover:underline">
            Try again
          </button>
        </p>
      )}
      {totals.data && (
        <dl className="flex flex-col gap-2 text-sm">
          <div className="flex justify-between text-[15px] font-bold">
            <dt>
              {totals.data.count} walk-in {totals.data.count === 1 ? "order" : "orders"}
            </dt>
            <dd className="font-display text-lg font-extrabold">{formatNaira(totals.data.total)}</dd>
          </div>
          {totals.data.byChannel.map((row) => (
            <div key={row.channel} className="flex justify-between text-muted">
              <dt>
                {CHANNEL_LABELS[row.channel] ?? row.channel} · {row.count}
              </dt>
              <dd className="font-semibold text-ink">{formatNaira(row.total)}</dd>
            </div>
          ))}
          {totals.data.byStaff.length > 0 && (
            <>
              <dt className="mt-2 text-xs font-bold tracking-[0.06em] text-muted uppercase">Taken by</dt>
              {totals.data.byStaff.map((row) => (
                <div key={row.staffId} className="flex justify-between text-muted">
                  <dt>
                    {row.staffName} · {row.count}
                  </dt>
                  <dd className="font-semibold text-ink">{formatNaira(row.total)}</dd>
                </div>
              ))}
            </>
          )}
        </dl>
      )}
    </Card>
  );
};

const StoreSettings = () => {
  const settings = useRequest(fetchStoreSettings);
  const uid = useId();
  const [form, setForm] = useState(null);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pausing, setPausing] = useState(false);
  const [toast, setToast] = useState(null);
  const clearToast = useCallback(() => setToast(null), []);
  const say = (message, tone = "success") => setToast({ id: Date.now(), message, tone });

  // The form is filled once, from the first copy, and again only from what
  // this page's own save answers. The settings are fetched again whenever
  // the board changes (every few seconds in service), and refilling then
  // would wipe what the admin is typing.
  if (settings.data && !form) {
    setForm(toForm(settings.data));
  }

  if (!settings.data && (settings.status === "offline" || settings.status === "error")) {
    return (
      <div className="flex flex-col gap-8">
        <PageHeader title="Store settings" />
        <div className="grid place-items-center pt-16">
          <EmptyState
            icon={wifiOffIcon}
            title={settings.status === "offline" ? "No internet connection" : "Couldn't load the store settings"}
            action={
              <button type="button" onClick={settings.reload} className={buttonStyles.ink}>
                Try again
              </button>
            }
          >
            Check the Wi‑Fi and try again.
          </EmptyState>
        </div>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title="Store settings" subtitle="Loading…" />
        <div className="h-60 animate-pulse rounded-[20px] bg-cream-light" />
      </div>
    );
  }

  const paused = settings.data.orderingPaused;
  const errors = {
    packFee: feeError(form.packFee),
    deliveryFee: feeError(form.deliveryFee),
    ...Object.fromEntries(DAYS.map(([day]) => [day, hoursError(form.hours[day])])),
  };
  const invalid = Object.values(errors).some(Boolean);
  const setHours = (day, patch) =>
    setForm((now) => ({ ...now, hours: { ...now.hours, [day]: { ...now.hours[day], ...patch } } }));

  const togglePause = async (nextPaused) => {
    setPausing(true);
    try {
      await saveStoreSettings({ orderingPaused: nextPaused });
      await settings.refresh();
      say(nextPaused ? "New orders paused. Customers can still see the menu." : "Taking orders again", nextPaused ? "info" : "success");
    } catch (error) {
      say(saveError(error), "error");
    } finally {
      setPausing(false);
    }
  };

  const save = async (event) => {
    event.preventDefault();
    setTried(true);
    if (invalid) return;
    setSaving(true);
    try {
      const saved = await saveStoreSettings({
        packFee: Number(form.packFee),
        deliveryFee: Number(form.deliveryFee),
        hours: Object.fromEntries(
          DAYS.map(([day]) => {
            const hours = form.hours[day];
            return [day, hours.open ? { open: hours.from, close: closing(hours.to) } : null];
          }),
        ),
      });
      setForm(toForm(saved));
      setTried(false);
      await settings.refresh();
      say("Store settings saved");
    } catch (error) {
      say(saveError(error), "error");
    } finally {
      setSaving(false);
    }
  };

  const show = (field) => tried && errors[field];

  return (
    <div className="flex flex-col gap-5 pb-10">
      <PageHeader
        title="Store settings"
        subtitle={paused ? "New orders are paused" : "Taking orders"}
      />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <form noValidate onSubmit={save} className="flex flex-col gap-4">
          <Card title="Fees">
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                ["packFee", "Take-away pack (each)", "Charged per dish that needs a pack."],
                ["deliveryFee", "Delivery fee", "Charged once per delivery order."],
              ].map(([field, label, hint]) => (
                <label key={field} htmlFor={`${uid}-${field}`} className="flex flex-col gap-1.5">
                  <span className="text-sm font-bold">{label}</span>
                  <span className="flex items-center gap-2">
                    <span aria-hidden="true" className="font-bold text-muted">
                      ₦
                    </span>
                    <input
                      id={`${uid}-${field}`}
                      inputMode="numeric"
                      value={form[field]}
                      onChange={(event) => setForm((now) => ({ ...now, [field]: event.target.value.replace(/[^\d]/g, "") }))}
                      aria-invalid={Boolean(show(field))}
                      aria-describedby={`${uid}-${field}-hint`}
                      className={`${fieldClass(show(field))} w-full`}
                    />
                  </span>
                  <span id={`${uid}-${field}-hint`} className={`text-xs ${show(field) ? "font-semibold text-tomato" : "text-muted"}`}>
                    {show(field) || hint}
                  </span>
                </label>
              ))}
            </div>
          </Card>

          <Card title="Opening hours">
            <p className="-mt-2 text-sm text-muted">Lagos time. Customers can only order while you’re open.</p>
            <ul className="flex flex-col divide-y divide-sand">
              {DAYS.map(([day, label]) => {
                const hours = form.hours[day];
                return (
                  <li key={day} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
                    <span className="w-28 font-bold">{label}</span>
                    <span className="flex items-center gap-2">
                      <Switch
                        checked={hours.open}
                        onChange={(open) => setHours(day, { open })}
                        label={`Open on ${label}`}
                      />
                      <span className={`text-[13px] font-bold ${hours.open ? "text-leaf" : "text-muted"}`}>
                        {hours.open ? "Open" : "Closed"}
                      </span>
                    </span>
                    {hours.open && (
                      <span className="flex items-center gap-2">
                        <input
                          type="time"
                          aria-label={`${label} opening time`}
                          value={opening(hours.from)}
                          onChange={(event) => setHours(day, { from: event.target.value })}
                          className={fieldClass(show(day))}
                        />
                        <span aria-hidden="true">to</span>
                        <input
                          type="time"
                          aria-label={`${label} closing time`}
                          value={opening(hours.to)}
                          onChange={(event) => setHours(day, { to: event.target.value })}
                          className={fieldClass(show(day))}
                        />
                      </span>
                    )}
                    {show(day) && <span className="w-full text-xs font-semibold text-tomato">{errors[day]}</span>}
                  </li>
                );
              })}
            </ul>
          </Card>

          <div className="flex justify-end">
            <button type="submit" disabled={saving} aria-busy={saving} className={buttonStyles.red}>
              {saving ? "Saving…" : "Save fees and hours"}
            </button>
          </div>
        </form>

        <div className="flex flex-col gap-4">
          <Card title="Taking orders">
            <div className="flex items-center gap-3">
              <Switch
                checked={!paused}
                onChange={(on) => togglePause(!on)}
                disabled={pausing}
                label="Taking new orders"
              />
              <span className="font-bold">{paused ? "Paused" : "Taking new orders"}</span>
            </div>
            <p className="text-sm text-muted">
              Pause when the kitchen is overwhelmed or out of gas. The menu stays visible; checkout says you’ve paused
              orders. Orders already placed carry on.
            </p>
          </Card>
          <CounterMoney />
        </div>
      </div>

      <Toast toast={toast} onDone={clearToast} />
    </div>
  );
};

export default StoreSettings;
