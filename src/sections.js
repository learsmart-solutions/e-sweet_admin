import gridIcon from "./assets/icons/grid.svg";
import listIcon from "./assets/icons/list.svg";
import bagIcon from "./assets/icons/bag.svg";
import utensilsIcon from "./assets/icons/utensils.svg";
import chartIcon from "./assets/icons/chart.svg";
import usersIcon from "./assets/icons/users.svg";
import shieldIcon from "./assets/icons/shield.svg";
import flameIcon from "./assets/icons/flame.svg";
import clockIcon from "./assets/icons/clock.svg";
import { lazy } from "react";

const ComponentKit = lazy(() => import("./pages/ComponentKit"));
const LiveOrders = lazy(() => import("./pages/orders/LiveOrders.jsx"));
const PickupCounter = lazy(() => import("./pages/counter/PickupCounter.jsx"));
const TeamRoles = lazy(() => import("./pages/team/TeamRoles.jsx"));
const KitchenOrders = lazy(() => import("./pages/kitchen/KitchenOrders.jsx"));
const MenuPage = lazy(() => import("./pages/menu/MenuPage"));
const OverviewPage = lazy(() => import("./pages/overview/OverviewPage.jsx"));
const SalesAnalytics = lazy(() => import("./pages/analytics/SalesAnalytics.jsx"));
const StoreSettings = lazy(() => import("./pages/store/StoreSettings.jsx"));

// The one list of dashboard sections. The sidebar, routing and permission
// checks all read it, so a section is added here and nowhere else.
//
// To build your section, set `page` to your page component, e.g.
//   page: lazy(() => import("./pages/orders/LiveOrders")),
// Until then the section shows a "coming soon" placeholder naming `owner`.
//
// `roles` follows the README's role table: Attendants run orders, the
// counter and the menu; Chefs see only the kitchen and the menu; only
// Admins see sales, customers and the team. Drivers never see the
// dashboard; they use the driver app at /driver.
export const SECTIONS = [
  {
    // Part 11: today's numbers, orders waiting on staff, sold-out stock,
    // drivers and the kitchen facts customers see. No Figma frame yet.
    id: "overview",
    path: "/overview",
    label: "Overview",
    icon: gridIcon,
    roles: ["admin", "attendant"],
    owner: "Debby",
    page: OverviewPage,
  },
  {
    id: "orders",
    path: "/orders",
    label: "Orders",
    title: "Live orders",
    icon: listIcon,
    roles: ["admin", "attendant"],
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
    roles: ["admin", "attendant"],
    owner: "Debby",
    // /counter is the till, /counter/queue the pickup queue.
    page: PickupCounter,
  },
  {
    // The chef's home: orders the attendant sent to the kitchen, each with
    // a Ready button (Figma Kitchen orders, 725:19141).
    id: "kitchen",
    path: "/kitchen",
    label: "Kitchen orders",
    icon: flameIcon,
    roles: ["admin", "chef"],
    owner: "Debby",
    // The red count: orders waiting to be cooked (see useNavCounts).
    badge: "toCook",
    page: KitchenOrders,
  },
  {
    id: "menu",
    path: "/menu",
    label: "Menu",
    title: "Menu and stock",
    icon: utensilsIcon,
    roles: ["admin", "attendant", "chef"],
    owner: "Heritage",
    page: MenuPage,
  },
  {
    // Pause new orders, fees and opening hours (GET/PATCH /api/admin/store),
    // plus today's counter money. No Figma frame yet.
    id: "store",
    path: "/store",
    label: "Store settings",
    icon: clockIcon,
    roles: ["admin"],
    owner: "Debby",
    page: StoreSettings,
  },
  {
    id: "analytics",
    path: "/analytics",
    label: "Sales analytics",
    icon: chartIcon,
    roles: ["admin"],
    owner: "Heritage",
    page: SalesAnalytics,
  },
  {
    id: "customers",
    path: "/customers",
    label: "Customers",
    icon: usersIcon,
    roles: ["admin"],
    owner: "Heritage",
    page: lazy(() => import("./pages/customers/CustomersPage")),
  },
  {
    id: "team",
    path: "/team",
    label: "Team & roles",
    icon: shieldIcon,
    roles: ["admin"],
    owner: "Aneeq",
    page: TeamRoles,
  },
  {
    // Every shared component with sample data, to check against Figma.
    // Not in the sidebar; open /kit directly.
    id: "kit",
    path: "/kit",
    label: "Component kit",
    roles: ["admin", "attendant"],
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
