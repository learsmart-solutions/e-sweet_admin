import shieldIcon from "../../assets/icons/shield.svg";
import usersIcon from "../../assets/icons/users.svg";
import flameIcon from "../../assets/icons/flame.svg";
import truckIcon from "../../assets/icons/truck.svg";

// Team & roles (Figma Part 2, 452:13887): what each role is for and what it
// can do. The table follows the README's role table, which is the agreed
// version (the Figma one still has "?" cells and the old Staff / Rider names).

export const ROLE_ORDER = ["admin", "attendant", "chef", "driver"];

export const ROLE_INFO = {
  admin: {
    label: "Admin",
    short: "Everything",
    description: "Runs the business. Sees everything, including sales and the team.",
    icon: shieldIcon,
    tone: "bg-tomato",
  },
  attendant: {
    label: "Attendant",
    short: "Orders, counter",
    description: "Runs the counter and live orders, sends orders to the kitchen and assigns drivers.",
    icon: usersIcon,
    tone: "bg-ink",
  },
  chef: {
    label: "Chef",
    short: "Kitchen, menu",
    description: "Uses Kitchen orders and the Menu: sees sent orders, marks them ready, marks dishes sold out.",
    icon: flameIcon,
    tone: "bg-sun",
  },
  driver: {
    label: "Driver",
    short: "Driver app",
    description: "Uses the driver app only: their own deliveries and the map. Never collects cash.",
    icon: truckIcon,
    tone: "bg-leaf",
  },
};

export const roleLabel = (role) => ROLE_INFO[role]?.label ?? role;

// true = can, false = can't, a string = can, with a limit.
export const PERMISSIONS = [
  { label: "See and move live orders, send to kitchen", admin: true, attendant: true, chef: false, driver: false },
  { label: "Kitchen orders: mark ready, send a dish back", admin: true, attendant: false, chef: true, driver: false },
  { label: "Assign drivers", admin: true, attendant: true, chef: false, driver: false },
  { label: "Switch dishes to sold out", admin: true, attendant: true, chef: true, driver: false },
  { label: "Change prices, descriptions and photos", admin: true, attendant: false, chef: false, driver: false },
  { label: "Cancel an order", admin: true, attendant: "Pending only, with a reason", chef: false, driver: false },
  { label: "Sales analytics and export", admin: true, attendant: false, chef: false, driver: false },
  { label: "Customers and automated messages", admin: true, attendant: false, chef: false, driver: false },
  { label: "Manage team and roles", admin: true, attendant: false, chef: false, driver: false },
  { label: "Driver app: own deliveries", admin: false, attendant: false, chef: false, driver: true },
];
