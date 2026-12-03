import { useSyncExternalStore } from "react";
import { countPendingOrders, getVersion, subscribe } from "./api";

// Counts shown on sidebar items (see `badge` in src/sections.js). Reads the
// stand-in API directly so the Orders count drops as soon as an order is
// marked ready.
export const useNavCounts = () => {
  useSyncExternalStore(subscribe, getVersion);
  return { pendingOrders: countPendingOrders() };
};
