import React, { useId, useRef, useState } from "react";
import useModal from "../../hooks/useModal";
import { buttonStyles } from "../../components/buttonStyles";
import { HISTORY_DAYS, dayKey } from "../../data/sales";
import { MAX_CUSTOM_DAYS } from "../../lib/api";
import { parseDay } from "../../lib/salesReport";
import calendarIcon from "../../assets/icons/calendar.svg";

// The range chips at the top of Sales analytics: Today, 7 days, 30 days,
// and Custom, which opens two date fields.
//   value  { range: "today" | "7d" | "30d" | "custom", from, to }

const PRESETS = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
];

const chip = (selected) =>
  `inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13px] font-bold whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-tomato ${
    selected ? "border-ink bg-ink text-cream-light" : "border-ink/15 bg-cream-light hover:border-ink/40"
  }`;

const shortDay = (key) => parseDay(key).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

const daysAgo = (days) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return dayKey(date);
};

const checkRange = (from, to) => {
  if (!from || !to) return "Pick a start and an end date.";
  if (to < from) return "The end date is before the start date.";
  if ((parseDay(to) - parseDay(from)) / 86400000 + 1 > MAX_CUSTOM_DAYS) return `Pick up to ${MAX_CUSTOM_DAYS} days.`;
  return null;
};

const CustomForm = ({ value, onApply, onClose }) => {
  const titleId = useId();
  const errorId = useId();
  const [from, setFrom] = useState(value.from ?? daysAgo(13));
  const [to, setTo] = useState(value.to ?? daysAgo(7));
  const [error, setError] = useState(null);
  const boxRef = useModal(true, onClose);
  const min = daysAgo(HISTORY_DAYS - MAX_CUSTOM_DAYS);
  const max = daysAgo(0);

  const apply = (event) => {
    event.preventDefault();
    const problem = checkRange(from, to);
    if (problem) setError(problem);
    else onApply({ range: "custom", from, to });
  };

  const field = (label, current, set) => (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-bold">
      {label}
      <input
        type="date"
        value={current}
        min={min}
        max={max}
        required
        aria-describedby={error ? errorId : undefined}
        aria-invalid={error ? true : undefined}
        onChange={(event) => {
          set(event.target.value);
          setError(null);
        }}
        className="h-10 rounded-xl border border-ink/15 bg-cream-light px-2.5 text-sm font-semibold outline-none focus:border-ink"
      />
    </label>
  );

  return (
    <>
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose} className="fixed inset-0 z-40 cursor-default" />
      <form
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onSubmit={apply}
        className="absolute top-full right-0 z-50 mt-2 flex w-[300px] flex-col gap-3 rounded-[20px] bg-cream-light p-4 shadow-[0_18px_40px_rgba(21,19,18,0.18)]"
      >
        <h2 id={titleId} className="text-sm font-bold">
          Custom range
        </h2>
        <div className="flex gap-2">
          {field("From", from, setFrom)}
          {field("To", to, setTo)}
        </div>
        <p className="text-xs text-muted">Up to {MAX_CUSTOM_DAYS} days, from the last 3 months.</p>
        {error && (
          <p id={errorId} role="alert" className="text-xs font-bold text-tomato">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className={`${buttonStyles.ghost} flex-1 px-3 py-2.5 text-sm`}>
            Cancel
          </button>
          <button type="submit" className={`${buttonStyles.ink} flex-1 px-3 py-2.5 text-sm`}>
            Show
          </button>
        </div>
      </form>
    </>
  );
};

const RangePicker = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);
  const customRef = useRef(null);
  const custom = value.range === "custom";

  return (
    <div role="group" aria-label="Date range" className="flex flex-wrap items-center gap-2">
      {PRESETS.map((preset) => (
        <button
          key={preset.id}
          type="button"
          aria-pressed={value.range === preset.id}
          onClick={() => onChange({ range: preset.id })}
          className={chip(value.range === preset.id)}
        >
          {preset.label}
        </button>
      ))}
      <div className="relative">
        <button
          ref={customRef}
          type="button"
          aria-pressed={custom}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
          className={chip(custom)}
        >
          <img src={calendarIcon} alt="" width="14" height="14" className={custom ? "invert" : ""} />
          {custom ? `${shortDay(value.from)} – ${shortDay(value.to)}` : "Custom"}
        </button>
        {open && (
          <CustomForm
            value={value}
            onClose={() => setOpen(false)}
            onApply={(next) => {
              setOpen(false);
              onChange(next);
            }}
          />
        )}
      </div>
    </div>
  );
};

export default RangePicker;
