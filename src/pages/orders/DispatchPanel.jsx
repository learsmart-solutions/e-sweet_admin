import React, { useMemo } from "react";
import LiveMap from "../../components/LiveMap";
import { Link } from "../../lib/router";
import { KITCHEN_LOCATION } from "../../lib/api";
import maximizeIcon from "../../assets/icons/maximize.svg";
import DriverList from "./DriverList";
import { dropOffsFor } from "./boardRules";

// "Dispatch" panel on the right of the Live orders board (Figma 445:10957):
// the live map, then the drivers. "Full screen" opens /orders/dispatch for
// busy times.

const DispatchPanel = ({ drivers, loading, dimmed, now }) => {
  const dropOffs = useMemo(() => dropOffsFor(drivers), [drivers]);

  return (
    <section
      aria-labelledby="dispatch-title"
      className={`flex min-h-0 min-w-0 flex-col gap-3 overflow-y-auto rounded-[20px] bg-cream-light p-3.5 ${
        dimmed ? "opacity-70" : ""
      }`}
    >
      <div className="flex items-center gap-2">
        <h2 id="dispatch-title" className="flex-1 font-display text-lg font-extrabold">
          Dispatch
        </h2>
        <Link
          to="/orders/dispatch"
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-ink/20 px-2.5 py-1.5 text-xs font-bold whitespace-nowrap outline-none hover:bg-white focus-visible:ring-2 focus-visible:ring-tomato"
        >
          <img src={maximizeIcon} alt="" width="14" height="14" />
          Full screen
        </Link>
      </div>

      <LiveMap
        compact
        kitchen={KITCHEN_LOCATION}
        drivers={drivers}
        dropOffs={dropOffs}
        className="h-[200px] w-full shrink-0 overflow-hidden rounded-2xl"
      />

      <ul className="flex items-center gap-2.5 text-[11px] text-muted">
        {[
          ["Kitchen", "bg-tomato"],
          ["Driver", "bg-ink"],
          ["Drop-off", "bg-tomato"],
        ].map(([label, dot]) => (
          <li key={label} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`size-2 rounded-full ${dot}`} />
            {label}
          </li>
        ))}
      </ul>

      <h3 className="text-[11px] font-bold tracking-[0.06em] text-muted">DRIVERS</h3>
      <DriverList drivers={drivers} loading={loading} now={now} />
    </section>
  );
};

export default DispatchPanel;
