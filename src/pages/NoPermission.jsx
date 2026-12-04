import React from "react";
import { Link } from "../lib/router";
import { ROLES, homeFor, homeNameFor } from "../lib/session";
import { buttonStyles } from "../components/buttonStyles";
import EmptyState from "../components/EmptyState";
import lockIcon from "../assets/icons/lock.svg";

// Figma "Sales analytics · No permission (Staff)" (457:14965), used for
// every section a role can't open, reached from a link. Admin-only
// sections keep the Figma title; others (a chef opening Live orders) name
// the role instead.
const NoPermission = ({ section, role }) => {
  const adminOnly = section.roles.length === 1 && section.roles[0] === "admin";
  return (
    <div className="grid min-h-[calc(100svh-48px)] place-items-center">
      <EmptyState
        icon={lockIcon}
        title={adminOnly ? "This page is for Admins" : `${ROLES[role].label}s can't open this page`}
        action={
          <Link to={homeFor(role)} className={buttonStyles.red}>
            Back to {homeNameFor(role)} →
          </Link>
        }
      >
        You opened a link to {section.label}. Ask an Admin if you need it.
      </EmptyState>
    </div>
  );
};

export default NoPermission;
