import React from "react";
import StatusPill from "../../components/ui/StatusPill";
import { formatWaiting } from "../../lib/format";
import logoMark from "../../assets/logo-mark.svg";
import maximizeIcon from "../../assets/icons/maximize.svg";
import mapPinIcon from "../../assets/icons/map-pin.svg";
import phoneIcon from "../../assets/icons/phone.svg";
import routeLine from "../../assets/icons/route.svg";

// "Dispatch" panel on the right of the Live orders board (Figma 445:10957).
// The map is drawn as a placeholder until a map provider is picked ("provider
// TBD" in Figma). The full-screen map is its own Part 2 screen.

const avatarTone = {
  "On the way": "bg-ink text-cream-light",
  Available: "bg-leaf text-cream-light",
  Offline: "bg-sand text-ink",
};

const riderDetail = (rider, now) => {
  if (rider.job) return `${rider.job.code} · ${formatWaiting(rider.job.history.at(-1).at, now)}`;
  if (rider.status === "Offline") return "Offline";
  return "No order";
};

const MapPlaceholder = () => (
  <div
    role="img"
    aria-label="Map placeholder showing the kitchen on Idiroko Road and drivers nearby"
    className="relative h-[200px] w-full shrink-0 overflow-hidden rounded-2xl bg-sand"
  >
    <div className="absolute top-5 left-[5%] h-[60px] w-[25%] rounded-lg bg-cream" />
    <div className="absolute top-2.5 left-[40%] h-[50px] w-[20%] rounded-lg bg-cream" />
    <div className="absolute top-[30px] left-[70%] h-10 w-[25%] rounded-lg bg-cream" />
    <div className="absolute top-[110px] left-[10%] h-[60px] w-[30%] rounded-lg bg-cream" />
    <div className="absolute top-[100px] left-[55%] h-[70px] w-[35%] rounded-lg bg-cream" />
    <div className="absolute inset-x-0 top-[90px] h-[7px] bg-cream-light" />
    <div className="absolute inset-y-0 left-[33%] w-[6px] bg-cream-light" />
    <div className="absolute inset-y-0 left-[62%] w-[6px] bg-cream-light" />
    <p className="absolute top-[76px] left-2 text-[10px] font-semibold text-muted">Idiroko Road</p>
    <img
      src={routeLine}
      alt=""
      className="absolute inset-y-0 left-0 h-full w-[220px] max-w-none"
    />
    <img src={logoMark} alt="" className="absolute top-[82px] left-[57px] h-6 w-auto" />
    <span className="absolute top-9 left-[127px] grid size-7 place-items-center rounded-full border-2 border-cream-light bg-ink font-display text-[13px] font-extrabold text-cream-light">
      M
    </span>
    <span className="absolute top-[130px] left-[30px] grid size-7 place-items-center rounded-full border-2 border-cream-light bg-leaf font-display text-[13px] font-extrabold text-cream-light">
      S
    </span>
    <img src={mapPinIcon} alt="" className="absolute -top-0.5 left-[127px] size-7" />
  </div>
);

const RiderSkeleton = () => (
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

// `embedded`: inside a SidePanel on tablet, which already has the title,
// so the card frame and header are left out.
const DispatchPanel = ({ riders, loading, dimmed, now, embedded = false }) => (
  <section
    aria-labelledby={embedded ? undefined : "dispatch-title"}
    aria-label={embedded ? "Drivers" : undefined}
    className={`flex min-h-0 min-w-0 flex-col gap-3 ${
      embedded ? "" : "overflow-y-auto rounded-[20px] bg-cream-light p-3.5"
    } ${dimmed ? "opacity-70" : ""}`}
  >
    <div className={embedded ? "hidden" : "flex items-center gap-2"}>
      <h2 id="dispatch-title" className="flex-1 font-display text-lg font-extrabold">
        Dispatch
      </h2>
      <button
        type="button"
        disabled
        title="The full-screen dispatch map is a Part 2 screen and isn't built yet"
        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-ink/20 px-2.5 py-1.5 text-xs font-bold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60"
      >
        <img src={maximizeIcon} alt="" width="14" height="14" />
        Full screen
      </button>
    </div>

    <MapPlaceholder />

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
    <ul className="flex flex-col gap-2">
      {loading
        ? [0, 1, 2].map((i) => <RiderSkeleton key={i} />)
        : riders.map((rider) => (
            <li key={rider.id} className="flex flex-col items-start gap-1.5 rounded-[14px] bg-cream p-2.5">
              <div className="flex w-full items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`grid size-[30px] shrink-0 place-items-center rounded-full font-display text-sm font-extrabold ${
                    avatarTone[rider.status] ?? avatarTone.Offline
                  }`}
                >
                  {rider.name.charAt(0)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{rider.name}</p>
                  <p className="truncate text-[11px] text-muted">{riderDetail(rider, now)}</p>
                </div>
                <a
                  href={`tel:${rider.phone.replace(/\s+/g, "")}`}
                  aria-label={`Call ${rider.name}`}
                  className="grid size-[30px] shrink-0 place-items-center rounded-full border border-ink/20 bg-cream-light outline-none hover:bg-white focus-visible:ring-2 focus-visible:ring-tomato"
                >
                  <img src={phoneIcon} alt="" width="14" height="14" />
                </a>
              </div>
              <StatusPill status={rider.status} />
            </li>
          ))}
    </ul>
  </section>
);

export default DispatchPanel;
