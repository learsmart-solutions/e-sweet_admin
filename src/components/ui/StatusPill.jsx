import React from "react";
import { STATUS_STYLES } from "./statusStyles";

// Figma "Admin status pill" (444:10572). One pill for orders, drivers and
// team members (see statusStyles.js for the list). The dot takes the text
// colour.
const StatusPill = ({ status, className = "" }) => (
  <span
    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap ${
      STATUS_STYLES[status] ?? STATUS_STYLES.Pending
    } ${className}`}
  >
    <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
    {status}
  </span>
);

export default StatusPill;
