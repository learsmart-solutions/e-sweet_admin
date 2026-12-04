import React, { useEffect } from "react";
import closeIcon from "../../assets/icons/close.svg";

// Figma "Toast" (shared from the Settings page): an ink pill at the bottom
// of the screen, e.g. "#ES-1050 is ready for pickup · customer notified".
//
//   const [toast, setToast] = useState(null);
//   setToast({ id: Date.now(), message: "Saved", tone: "success" });
//   <Toast toast={toast} onDone={() => setToast(null)} />
//
// tone: "success" (green tick) | "error" (red cross) | "info" (blue dot).
// A new `id` restarts the timer, even for the same message.
const TOAST_MS = 3200;

const tones = {
  success: "bg-leaf",
  error: "bg-tomato",
  info: "bg-sky",
};

const Tick = () => (
  <svg viewBox="0 0 12 12" width="12" height="12" fill="none" aria-hidden="true">
    <path
      d="m2.5 6.2 2.3 2.3 4.7-5"
      stroke="#FFFBF3"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const Toast = ({ toast, onDone }) => {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(onDone, TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast, onDone]);

  const tone = toast?.tone ?? "success";

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-[70] flex justify-center px-4"
    >
      {toast && (
        <div
          key={toast.id}
          className="flex animate-[toast-in_200ms_ease-out] items-center gap-2.5 rounded-[14px] bg-ink py-3 pr-[18px] pl-3 shadow-[0_8px_12px_rgba(20,18,18,0.25)]"
        >
          <span
            className={`grid size-[26px] shrink-0 place-items-center rounded-full ${tones[tone] ?? tones.success}`}
          >
            {tone === "error" ? (
              <img src={closeIcon} alt="" width="12" height="12" className="brightness-0 invert" />
            ) : tone === "success" ? (
              <Tick />
            ) : (
              <span className="size-2 rounded-full bg-ink" />
            )}
          </span>
          <p className="text-sm font-semibold text-cream-light">{toast.message}</p>
        </div>
      )}
    </div>
  );
};

export default Toast;
