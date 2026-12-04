import React, { useEffect, useMemo } from "react";
import LiveMap from "../../components/LiveMap";
import { Link, navigate } from "../../lib/router";
import { KITCHEN_LOCATION } from "../../lib/api";
import closeIcon from "../../assets/icons/close.svg";
import DriverList from "./DriverList";
import { dropOffsFor } from "./boardRules";

// Figma "Admin · Dispatch · Full-screen map" (452:13767), at
// /orders/dispatch: the live map over the whole screen for busy times,
// with the drivers on the right. Escape or "Exit full screen" goes back to
// Live orders.

// Keep markers clear of the title bar (top) and the drivers panel (right).
const FIT_PADDING = { topLeft: [60, 120], bottomRight: [400, 60] };

const DispatchFullScreen = ({ drivers, loading, now }) => {
  const dropOffs = useMemo(() => dropOffsFor(drivers), [drivers]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") navigate("/orders");
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const count = (status) => drivers.filter((driver) => driver.status === status).length;

  return (
    <section aria-labelledby="dispatch-full-title" className="fixed inset-0 z-40 bg-sand">
      <LiveMap
        kitchen={KITCHEN_LOCATION}
        drivers={drivers}
        dropOffs={dropOffs}
        fitPadding={FIT_PADDING}
        className="absolute inset-0"
      />

      <div className="pointer-events-none absolute inset-x-4 top-4 z-[500] flex flex-wrap items-start gap-4 sm:inset-x-6 sm:top-6">
        <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-[20px] bg-cream-light py-3 pr-3 pl-5 shadow-lg">
          <h1 id="dispatch-full-title" className="font-display text-xl font-extrabold">
            Dispatch · full screen
          </h1>
          <p className="text-sm text-muted">
            {loading
              ? "Loading drivers…"
              : `${count("On the way")} out · ${count("Available")} available · ${count("Offline")} offline`}
          </p>
          <Link
            to="/orders"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-bold text-cream-light outline-none hover:bg-card focus-visible:ring-2 focus-visible:ring-tomato focus-visible:ring-offset-2"
          >
            <img src={closeIcon} alt="" width="14" height="14" className="brightness-0 invert" />
            Exit full screen
          </Link>
        </div>
      </div>

      <aside
        aria-label="Drivers"
        className="absolute top-24 right-4 bottom-10 z-[500] flex w-[min(340px,calc(100%-32px))] flex-col gap-3 overflow-y-auto rounded-[24px] bg-cream-light p-4 shadow-lg sm:top-6 sm:right-6 sm:bottom-auto sm:max-h-[calc(100%-48px)]"
      >
        <h2 className="font-display text-lg font-extrabold">Drivers</h2>
        <DriverList drivers={drivers} loading={loading} now={now} roomy />
      </aside>
    </section>
  );
};

export default DispatchFullScreen;
