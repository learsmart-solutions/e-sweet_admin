import React from "react";
import { KITCHEN_WAITING_LABEL } from "./boardRules";

// Figma: the greyed bar on a Pending card once it's been sent to the
// kitchen. It isn't a button; the chef marks the order ready.
const KitchenWaiting = () => (
  <p className="grid min-h-12 w-full place-items-center rounded-full bg-[#ede3d1] px-4 py-3 text-center text-sm font-bold text-[#8a7d73]">
    {KITCHEN_WAITING_LABEL}
  </p>
);

export default KitchenWaiting;
