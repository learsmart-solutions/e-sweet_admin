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

      {/* One layer for the header and the drivers panel. On phones they stack,
          so the panel starts below the header however many rows it wraps to;
          from sm up the panel sits on the right. */}
      <div className="pointer-events-none absolute inset-x-4 top-4 bottom-10 z-[500] flex flex-col gap-3 sm:inset-x-6 sm:top-6 sm:bottom-6 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="pointer-events-auto flex flex-wrap items-center gap-3 self-start rounded-[20px] bg-cream-light py-3 pr-3 pl-5 shadow-lg">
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

        <aside
          aria-label="Drivers"
          className="pointer-events-auto flex min-h-0 w-full flex-col gap-3 overflow-y-auto rounded-[24px] bg-cream-light p-4 shadow-lg sm:max-h-full sm:w-[340px] sm:shrink-0"
        >
          <h2 className="font-display text-lg font-extrabold">Drivers</h2>
          <DriverList drivers={drivers} loading={loading} now={now} roomy />
        </aside>
      </div>
    </section>
  );
};

export default DispatchFullScreen;
