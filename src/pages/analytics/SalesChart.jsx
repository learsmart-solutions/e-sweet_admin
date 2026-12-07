import React, { useState } from "react";
import Segmented from "./Segmented";
import { formatNaira } from "../../lib/format";
import { RUSH_HOURS } from "../../lib/salesReport";

// Figma "Breakdown of sales" (456:14440 By day, 457:14543 By hour): sun
// bars with the number above. By day, the best day is red; by hour, the
// lunch and dinner rushes are red. A one-day range only has By hour.

// 212400 → "₦212k", 1284500 → "₦1.3m"
const compactNaira = (amount) => {
  if (amount >= 1_000_000) return `₦${(amount / 1_000_000).toFixed(1).replace(/\.0$/, "")}m`;
  if (amount >= 1000) return `₦${Math.round(amount / 1000)}k`;
  return formatNaira(amount);
};

const weekday = (iso, style = "short") => new Date(iso).toLocaleDateString("en-GB", { weekday: style });
const longDay = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
const hourLabel = (hour) => String(hour).padStart(2, "0");

const Bars = ({ label, bars, compact }) => {
  const max = Math.max(1, ...bars.map((bar) => bar.value));
  return (
    <ul aria-label={label} className={`flex h-[250px] items-end ${compact ? "gap-1" : "gap-1.5 sm:gap-2.5"}`}>
      {bars.map((bar) => (
        <li key={bar.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
          <span className="sr-only">
            {bar.long}: {bar.valueLong}
          </span>
          <span
            aria-hidden="true"
            className={`text-center leading-none font-bold whitespace-nowrap ${compact ? "text-[10px]" : "text-[11px]"} ${
              bar.hot ? "text-tomato" : "text-muted"
            } ${bar.hideValue ? "invisible" : ""}`}
          >
            {bar.valueLabel}
          </span>
          <span
            aria-hidden="true"
            title={`${bar.long}: ${bar.valueLong}`}
            style={{ height: `${Math.max(2, (bar.value / max) * 190)}px` }}
            className={`w-full ${compact ? "rounded-t-md" : "rounded-t-lg"} ${bar.hot ? "bg-tomato" : "bg-sun"}`}
          />
          <span
            aria-hidden="true"
            className={`leading-none font-semibold text-muted ${compact ? "text-[11px]" : "text-xs"} ${
              bar.hideLabel ? "invisible" : ""
            }`}
          >
            {bar.label}
          </span>
        </li>
      ))}
    </ul>
  );
};

const SalesChart = ({ report }) => {
  const oneDay = report.period.days === 1;
  const [chosen, setChosen] = useState("day");
  const view = oneDay ? "hour" : chosen;

  let chart;
  if (view === "day") {
    const many = report.byDay.length > 14;
    const best = Math.max(...report.byDay.map((day) => day.revenue));
    chart = (
      <Bars
        label="Revenue by day"
        compact={many}
        bars={report.byDay.map((day, index) => ({
          key: day.date,
          value: day.revenue,
          hot: day.revenue > 0 && day.revenue === best,
          label: many ? new Date(day.date).getDate() : weekday(day.date),
          // 30 bars don't have room for every number: show the best day's.
          hideValue: many && day.revenue !== best,
          hideLabel: many && index % 3 !== 0 && index !== report.byDay.length - 1,
          valueLabel: compactNaira(day.revenue),
          long: longDay(day.date),
          valueLong: `${formatNaira(day.revenue)} from ${day.orders} orders`,
        }))}
      />
    );
  } else {
    chart = (
      <Bars
        label={oneDay ? "Orders by hour" : "Average orders by hour"}
        compact
        bars={report.byHour.map((slot) => ({
          key: slot.hour,
          value: slot.orders,
          hot: RUSH_HOURS.includes(slot.hour),
          label: hourLabel(slot.hour),
          valueLabel: slot.orders,
          long: `${hourLabel(slot.hour)}:00–${hourLabel(slot.hour)}:59`,
          valueLong: `${slot.orders} orders${oneDay ? "" : " a day on average"}`,
        }))}
      />
    );
  }

  return (
    <section aria-labelledby="sales-breakdown" className="flex min-w-0 flex-col gap-4 rounded-[20px] bg-cream-light p-[18px]">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="sales-breakdown" className="min-w-0 flex-1 font-display text-lg font-extrabold">
          Breakdown of sales
        </h2>
        {!oneDay && (
          <Segmented
            label="Show sales"
            value={view}
            onChange={setChosen}
            options={[
              { id: "day", label: "By day" },
              { id: "hour", label: "By hour" },
            ]}
          />
        )}
      </div>
      {chart}
      {view === "hour" && (
        <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted">
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2.5 rounded-sm bg-tomato" />
            Lunch rush 12–14 and dinner rush 18–20
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2.5 rounded-sm bg-sun" />
            {oneDay ? "Orders in each hour today" : `Orders per hour, average of ${report.period.days} days`}
          </li>
        </ul>
      )}
    </section>
  );
};

export default SalesChart;
