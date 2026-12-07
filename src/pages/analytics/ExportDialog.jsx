import React, { useEffect, useId, useState } from "react";
import useModal from "../../hooks/useModal";
import { buttonStyles } from "../../components/buttonStyles";
import closeIcon from "../../assets/icons/close.svg";
import checkIcon from "../../assets/icons/check.svg";
import loaderIcon from "../../assets/icons/loader.svg";

// Figma "Sales analytics · Export" (457:14804). Pick Excel or CSV, then
// Download. While the file is made the dialog can be closed: the page keeps
// going and downloads it when it's ready.

const FORMATS = [
  { id: "xlsx", label: "Excel (.xlsx)", help: "Opens in Excel or Google Sheets" },
  { id: "csv", label: "CSV", help: "For other tools" },
];

const CONTENTS = [
  "One row per order: code, time, items, type, payment, total",
  "Daily totals and the summary tiles",
  "Product performance (all dishes)",
];

// Creeps towards 90% while preparing; the download jumps it to the end.
const Progress = () => {
  const [width, setWidth] = useState(6);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setWidth(90));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <span aria-hidden="true" className="block h-2 overflow-hidden rounded-full bg-cream-light">
      <span
        className="block h-full rounded-full bg-ink transition-[width] duration-[2500ms] ease-out"
        style={{ width: `${width}%` }}
      />
    </span>
  );
};

const ExportDialog = ({ open, periodLabel, orderCount, format, onFormatChange, preparing, onDownload, onClose }) => {
  const titleId = useId();
  const boxRef = useModal(open, onClose);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto px-4 py-6">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-ink/50"
      />
      <section
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex w-full max-w-[500px] flex-col gap-3.5 rounded-[26px] bg-cream-light p-7"
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="font-display text-2xl font-extrabold">
              Export sales
            </h2>
            <p className="text-sm text-muted">{periodLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-9 shrink-0 place-items-center rounded-full border-[1.5px] border-ink outline-none hover:bg-sand/60 focus-visible:ring-2 focus-visible:ring-tomato"
          >
            <img src={closeIcon} alt="" width="18" height="18" />
          </button>
        </div>

        <div role="radiogroup" aria-label="File type" className="grid gap-2.5 sm:grid-cols-2">
          {FORMATS.map((option) => {
            const selected = option.id === format;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={preparing}
                onClick={() => onFormatChange(option.id)}
                className={`flex flex-col gap-0.5 rounded-2xl border-2 p-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:cursor-not-allowed ${
                  selected ? "border-tomato bg-tomato/8" : "border-sand bg-cream hover:border-ink/30"
                }`}
              >
                <span className="text-[15px] font-bold">{option.label}</span>
                <span className="text-xs text-muted">{option.help}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 rounded-2xl bg-cream p-3.5">
          <h3 className="text-sm font-bold">What's in the file</h3>
          <ul className="flex flex-col gap-1.5">
            {CONTENTS.map((item) => (
              <li key={item} className="flex items-start gap-2 text-[13px] leading-5">
                <img src={checkIcon} alt="" width="16" height="16" className="mt-0.5 shrink-0" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        {preparing && (
          <div role="status" className="flex flex-col gap-2.5 rounded-2xl bg-sky/40 p-3.5">
            <p className="flex items-center gap-2 text-sm font-bold">
              <img src={loaderIcon} alt="" width="18" height="18" className="animate-spin motion-reduce:animate-none" />
              Preparing your file… {orderCount} orders
            </p>
            <Progress />
            <p className="text-xs text-muted">You can keep working. We'll download it when it's ready.</p>
          </div>
        )}

        <div className="flex gap-2.5">
          <button type="button" onClick={onClose} className={`${buttonStyles.ghost} min-w-0 flex-1 px-4`}>
            Close
          </button>
          <button
            type="button"
            onClick={onDownload}
            disabled={preparing}
            aria-busy={preparing}
            className={`${buttonStyles.ink} min-w-0 flex-1 px-4`}
          >
            {preparing ? "Preparing…" : "Download"}
          </button>
        </div>
      </section>
    </div>
  );
};

export default ExportDialog;
