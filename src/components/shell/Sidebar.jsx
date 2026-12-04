import React from "react";
import { Link } from "../../lib/router";
import { ROLES, initialOf } from "../../lib/session";
import BrandLogo from "../BrandLogo";
import logoutIcon from "../../assets/icons/logout.svg";

// Figma "Sidebar" (444:10740). Expanded is 248px wide, collapsed 80px with
// icons only. The active item is ink with light text; its icon is turned
// light with a filter so the Figma icon files stay as they are.

const Badge = ({ count, collapsed }) =>
  count > 0 ? (
    <span
      className={`rounded-full bg-tomato px-[7px] py-0.5 text-xs leading-none font-bold text-cream-light ${
        collapsed ? "absolute top-0.5 left-[26px]" : ""
      }`}
    >
      {count}
    </span>
  ) : null;

const NavItem = ({ section, active, collapsed, count, onNavigate }) => (
  <Link
    to={section.path}
    onClick={onNavigate}
    aria-current={active ? "page" : undefined}
    aria-label={
      collapsed ? (count > 0 ? `${section.label} (${count})` : section.label) : undefined
    }
    title={collapsed ? section.label : undefined}
    className={`relative flex items-center gap-3 rounded-xl text-[15px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-tomato ${
      collapsed ? "p-[11px]" : "w-full px-3 py-[11px]"
    } ${active ? "bg-ink text-cream-light" : "text-ink hover:bg-sand/60"}`}
  >
    <img
      src={section.icon}
      alt=""
      width="20"
      height="20"
      className={`size-5 shrink-0 ${active ? "brightness-0 invert" : ""}`}
    />
    {!collapsed && <span className="min-w-0 flex-1">{section.label}</span>}
    <Badge count={count} collapsed={collapsed} />
  </Link>
);

const Avatar = ({ session }) => (
  <span
    aria-hidden="true"
    className={`grid size-9 shrink-0 place-items-center rounded-full font-display text-base font-extrabold text-cream-light ${
      session.role === "admin" ? "bg-tomato" : "bg-ink"
    }`}
  >
    {initialOf(session.name)}
  </span>
);

const Sidebar = ({
  sections,
  activeId,
  counts,
  session,
  collapsed = false,
  onLogoClick,
  logoExpanded,
  onNavigate,
  onSignOut,
}) => (
  <nav
    aria-label="Admin"
    className={`flex h-full flex-col gap-1 border-r border-sand bg-cream-light pt-6 pb-5 ${
      collapsed ? "w-20 items-center px-3" : "w-62 px-4"
    }`}
  >
    <div className={`flex items-center gap-1.5 pb-5 ${collapsed ? "" : "px-2"}`}>
      {collapsed ? (
        // Tablet: tapping the logo opens the full sidebar as an overlay.
        <button
          type="button"
          onClick={onLogoClick}
          aria-label="Open menu"
          aria-expanded={logoExpanded}
          className="rounded-lg px-2 outline-none focus-visible:ring-2 focus-visible:ring-tomato"
        >
          <BrandLogo markOnly />
        </button>
      ) : (
        <>
          <BrandLogo />
          {/* Figma: chefs see "KITCHEN" beside the logo. */}
          <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] text-cream-light">
            {session.role === "chef" ? "KITCHEN" : "ADMIN"}
          </span>
        </>
      )}
    </div>

    {sections.map((section) => (
      <NavItem
        key={section.id}
        section={section}
        active={section.id === activeId}
        collapsed={collapsed}
        count={section.badge ? counts[section.badge] : 0}
        onNavigate={onNavigate}
      />
    ))}

    <div className="flex-1" />

    {collapsed ? (
      <div className="py-2" title={`${session.name} · ${ROLES[session.role].label}`}>
        <Avatar session={session} />
      </div>
    ) : (
      <div className="flex w-full items-center gap-2.5 rounded-[14px] bg-cream px-2.5 py-3">
        <Avatar session={session} />
        <div className="flex min-w-0 flex-1 flex-col gap-px leading-normal">
          <span className="truncate text-sm font-bold">{session.name}</span>
          <span className="text-xs text-muted">{ROLES[session.role].label}</span>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          aria-label="Sign out"
          title="Sign out"
          className="grid size-8 shrink-0 place-items-center rounded-lg outline-none hover:bg-sand focus-visible:ring-2 focus-visible:ring-tomato"
        >
          <img src={logoutIcon} alt="" width="18" height="18" className="size-[18px]" />
        </button>
      </div>
    )}
  </nav>
);

export default Sidebar;
