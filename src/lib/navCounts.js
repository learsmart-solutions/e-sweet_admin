import { useSyncExternalStore } from "react";
import { countPendingOrders, countToCook, getVersion, subscribe } from "./api";

// Counts shown on sidebar items (see `badge` in src/sections.js). Reads the
// stand-in API directly so the counts drop as soon as an order moves on:
// Orders counts pending orders, Kitchen orders the ones left to cook.
export const useNavCounts = () => {
  useSyncExternalStore(subscribe, getVersion);
  return { pendingOrders: countPendingOrders(), toCook: countToCook() };
};
