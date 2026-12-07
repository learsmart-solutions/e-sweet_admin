import React from "react";
import StatusPill from "../../components/ui/StatusPill";
import { isStale } from "../../lib/location";
import { formatClock } from "../../lib/format";
import phoneIcon from "../../assets/icons/phone.svg";
import wifiOffIcon from "../../assets/icons/wifi-off.svg";
import { minutesToDropOff } from "./boardRules";

// The drivers beside the dispatch map (Live orders panel and full screen).
// A driver on the way whose location stops updating gets the Figma "no
// signal" card: last known spot, a nudge to call, and the order stays On
// the way.

const avatarTone = {
  "On the way": "bg-ink text-cream-light",
  Available: "bg-leaf text-cream-light",
  Offline: "bg-sand text-ink",
};

const minutesSince = (iso, now) => Math.max(0, Math.round((now - Date.parse(iso)) / 60000));

const detail = (driver, now) => {
  if (driver.status === "Offline") {
    return driver.fix ? `Last seen ${formatClock(driver.fix.at)}` : "Offline";
  }
  if (driver.job) {
    if (isStale(driver.fix, now)) {
      return `${driver.job.code} · last seen ${driver.fix ? minutesSince(driver.fix.at, now) : "?"} min ago`;
    }
    const eta = minutesToDropOff(driver.fix, driver.job.dropOff);
    return `${driver.job.code}${eta ? ` · ${eta} min to drop-off` : ""}`;
  }
  if (driver.pickup) return `Picking up ${driver.pickup.code} at the kitchen`;
  return "No order · at the kitchen";
};

const Skeleton = () => (
  <li aria-hidden="true" className="flex flex-col gap-1.5 rounded-[14px] bg-cream p-2.5 opacity-60">
    <div className="flex items-center gap-2">
      <span className="size-[30px] rounded-full bg-sand" />
      <span className="flex flex-1 flex-col gap-1">
        <span className="h-3 w-16 rounded-full bg-sand" />
        <span className="h-2.5 w-24 rounded-full bg-sand" />
      </span>
    </div>
    <span className="h-5 w-24 rounded-full bg-sand" />
  </li>
);

const DriverList = ({ drivers, loading, now, roomy = false }) => (
  <ul className="flex flex-col gap-2">
    {loading
      ? [0, 1, 2].map((i) => <Skeleton key={i} />)
      : drivers.map((driver) => {
          const noSignal = driver.status === "On the way" && isStale(driver.fix, now);
          return (
            <li
              key={driver.id}
              className={`flex flex-col items-start gap-1.5 rounded-[14px] p-2.5 ${
                noSignal ? "border-[1.5px] border-tomato bg-tomato/10" : "bg-cream"
              } ${roomy ? "p-3" : ""}`}
            >
              <div className="flex w-full items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`grid size-[30px] shrink-0 place-items-center rounded-full font-display text-sm font-extrabold ${
                    avatarTone[driver.status] ?? avatarTone.Offline
                  }`}
                >
                  {driver.name.charAt(0)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{driver.name}</p>
                  <p className={`truncate text-[11px] ${noSignal ? "text-tomato" : "text-muted"}`}>
                    {detail(driver, now)}
                  </p>
                </div>
                <a
                  href={`tel:${driver.phone.replace(/\s+/g, "")}`}
                  aria-label={`Call ${driver.name}`}
                  className={`flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-ink/20 bg-cream-light text-[13px] font-bold outline-none hover:bg-white focus-visible:ring-2 focus-visible:ring-tomato ${
                    roomy ? "h-9 px-3" : "size-[30px]"
                  }`}
                >
                  <img src={phoneIcon} alt="" width="14" height="14" />
                  {roomy && <span aria-hidden="true">Call</span>}
                </a>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill status={driver.status} />
                {noSignal && (
                  <span className="flex items-center gap-1 text-xs font-bold text-tomato">
                    <img src={wifiOffIcon} alt="" width="13" height="13" className="[filter:invert(23%)_sepia(90%)_saturate(4000%)_hue-rotate(350deg)]" />
                    Location not updating
                  </span>
                )}
              </div>
              {noSignal && roomy && (
                <p className="text-xs leading-5">
                  No signal? The map shows their last known spot. Give them a call; the order stays
                  “On the way”.
                </p>
              )}
            </li>
          );
        })}
  </ul>
);

export default DriverList;
