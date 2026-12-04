import gridIcon from "./assets/icons/grid.svg";
import listIcon from "./assets/icons/list.svg";
import bagIcon from "./assets/icons/bag.svg";
import utensilsIcon from "./assets/icons/utensils.svg";
import chartIcon from "./assets/icons/chart.svg";
import usersIcon from "./assets/icons/users.svg";
import shieldIcon from "./assets/icons/shield.svg";
import { lazy } from "react";

const ComponentKit = lazy(() => import("./pages/ComponentKit"));
const LiveOrders = lazy(() => import("./pages/orders/LiveOrders.jsx"));
const PickupCounter = lazy(() => import("./pages/counter/PickupCounter.jsx"));

// The one list of dashboard sections. The sidebar, routing and permission
// checks all read it, so a section is added here and nowhere else.
//
// To build your section, set `page` to your page component, e.g.
//   page: lazy(() => import("./pages/orders/LiveOrders")),
// Until then the section shows a "coming soon" placeholder naming `owner`.
//
// `roles` follows the README's role table: Staff run orders, the counter
// and the menu, and can view customers; only Admins see sales and the team.
// Riders never see the dashboard; they use the rider app at /rider.
export const SECTIONS = [
  {
    id: "overview",
    path: "/overview",
    label: "Overview",
    icon: gridIcon,
    roles: ["admin", "staff"],
    owner: "Not designed yet",
  },
  {
    id: "orders",
    path: "/orders",
    label: "Orders",
    title: "Live orders",
    icon: listIcon,
    roles: ["admin", "staff"],
    owner: "Debby",
    // The red count in the sidebar (see useNavCounts).
    badge: "pendingOrders",
    page: LiveOrders,
  },
  {
    id: "counter",
    path: "/counter",
    label: "Pickup counter",
    icon: bagIcon,
    roles: ["admin", "staff"],
    owner: "Debby",
    // /counter is the till, /counter/queue the pickup queue.
    page: PickupCounter,
  },
  {
    id: "menu",
    path: "/menu",
    label: "Menu",
    title: "Menu and stock",
    icon: utensilsIcon,
    roles: ["admin", "staff"],
    owner: "Aneeq",
  },
  {
    id: "analytics",
    path: "/analytics",
    label: "Sales analytics",
    icon: chartIcon,
    roles: ["admin"],
    owner: "Heritage",
  },
  {
    id: "customers",
    path: "/customers",
    label: "Customers",
    icon: usersIcon,
    roles: ["admin", "staff"],
    owner: "Aneeq",
  },
  {
    id: "team",
    path: "/team",
    label: "Team & roles",
    icon: shieldIcon,
    roles: ["admin"],
    owner: "Aneeq",
  },
  {
    // Every shared component with sample data, to check against Figma.
    // Not in the sidebar; open /kit directly.
    id: "kit",
    path: "/kit",
    label: "Component kit",
    roles: ["admin", "staff"],
    owner: "Heritage",
    hidden: true,
    page: ComponentKit,
  },
];

// /orders and anything under it (/orders/ES-1051) belong to Orders.
export const findSection = (route) =>
  SECTIONS.find(
    (section) =>
      route === section.path || route.startsWith(`${section.path}/`),
  ) ?? null;

export const canOpen = (section, role) => section.roles.includes(role);

// Sidebar items for a role. Sections marked `hidden` open only by link.
export const sectionsFor = (role) =>
  SECTIONS.filter((section) => !section.hidden && canOpen(section, role));
