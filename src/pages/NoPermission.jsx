import React from "react";
import { Link } from "../lib/router";
import { homeFor } from "../lib/session";
import { buttonStyles } from "../components/buttonStyles";
import EmptyState from "../components/EmptyState";
import lockIcon from "../assets/icons/lock.svg";

// Figma "Sales analytics · No permission (Staff)" (457:14965), used for
// every Admin-only section a Staff member opens from a link.
const NoPermission = ({ section, role }) => (
  <div className="grid min-h-[calc(100svh-48px)] place-items-center">
    <EmptyState
      icon={lockIcon}
      title="This page is for Admins"
      action={
        <Link to={homeFor(role)} className={buttonStyles.red}>
          Back to live orders →
        </Link>
      }
    >
      You opened a link to {section.label}. Ask an Admin if you need it.
    </EmptyState>
  </div>
);

export default NoPermission;
