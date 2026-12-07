import React, { useMemo } from "react";
import LiveMap from "../../components/LiveMap";
import useRiderLocations from "../../hooks/useRiderLocations";
import { KITCHEN_LOCATION } from "../../lib/api";

// The driver's map on the delivery screen: the kitchen, where they are and
// the drop-off for this order (Figma "Rider · Current delivery"). Hidden
// from screen readers; the address card below says where to go, and
// "Directions" opens turn-by-turn in Google Maps.
const DeliveryMap = ({ order, riderName }) => {
  const fixes = useRiderLocations();
  const fix = fixes[order.riderId];

  const driver = useMemo(
    () => ({
      id: order.riderId,
      name: riderName,
      status: order.status === "On the way" ? "On the way" : "Available",
      job: order.status === "On the way" ? order : null,
      fix,
    }),
    [order, riderName, fix],
  );
  const drivers = useMemo(() => (fix ? [driver] : []), [driver, fix]);
  const dropOffs = useMemo(
    () => (order.dropOff ? [{ id: order.id, code: order.code, ...order.dropOff }] : []),
    [order],
  );

  return (
    <div aria-hidden="true" className="h-[190px] w-full shrink-0 overflow-hidden rounded-[18px]">
      <LiveMap
        compact
        kitchen={KITCHEN_LOCATION}
        drivers={drivers}
        dropOffs={dropOffs}
        className="size-full"
        label={`Map to ${order.address}`}
      />
    </div>
  );
};

export default DeliveryMap;
