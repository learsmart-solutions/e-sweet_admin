import React from "react";
import { initialOf } from "../../lib/session";
import routeLine from "../../assets/rider/route.svg";
import pinIcon from "../../assets/rider/pin-large.svg";

// Figma "Map (placeholder)": drawn blocks and a dashed route until the
// real map is chosen (needs the backend's rider tracking). Hidden from
// screen readers; the address card below says where to go.
const BLOCKS = [
  "left-[10px] top-[10px] h-[70px] w-[120px]",
  "left-[150px] top-[20px] size-[90px]",
  "left-[250px] top-[10px] h-[60px] w-[110px]",
  "left-[20px] top-[110px] h-[60px] w-[140px]",
  "left-[200px] top-[120px] h-[60px] w-[150px]",
];

const MapPlaceholder = ({ riderName }) => (
  <div aria-hidden="true" className="h-[170px] w-full shrink-0 overflow-hidden rounded-[18px] bg-sand">
    <div className="relative mx-auto h-[170px] w-[358px]">
      {BLOCKS.map((position) => (
        <div key={position} className={`absolute rounded-lg bg-cream ${position}`} />
      ))}
      <div className="absolute top-[92px] left-0 h-3 w-[358px] bg-cream-light" />
      <div className="absolute top-0 left-[136px] h-[170px] w-2.5 bg-cream-light" />
      <div className="absolute top-0 left-[236px] h-[170px] w-2.5 bg-cream-light" />
      <img src={routeLine} alt="" className="absolute inset-0 h-[170px] w-[358px]" />
      <span className="absolute top-[128px] left-[128px] grid size-[26px] place-items-center rounded-full border-[3px] border-cream-light bg-ink font-display text-xs font-extrabold text-cream-light">
        {initialOf(riderName)}
      </span>
      <img src={pinIcon} alt="" width="30" height="30" className="absolute top-3 left-[288px]" />
    </div>
  </div>
);

export default MapPlaceholder;
