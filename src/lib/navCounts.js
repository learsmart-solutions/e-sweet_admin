import { useEffect, useSyncExternalStore } from "react";
import { countPendingOrders, countToCook, getVersion, startBoardPolling, subscribe } from "./api";

// Counts shown on sidebar items (see `badge` in src/sections.js), from the
// kitchen board the dashboard keeps polling (lib/api.js), so they move as
// soon as an order does: Orders counts orders waiting to be sent to the
// kitchen, Kitchen orders the ones left to cook.
export const useNavCounts = () => {
  useEffect(() => {
    startBoardPolling();
  }, []);
  useSyncExternalStore(subscribe, getVersion);
  return { pendingOrders: countPendingOrders(), toCook: countToCook() };
};
