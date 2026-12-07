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

// What changes for the person when their role changes (Figma "Edit
// member"). The real API ends their sessions when a role changes, so they
// log in again and land on their new home. A driver who stops driving
// gives up their queued deliveries (api.js updateTeamMember).
export const roleChangeNote = (name, from, to) => {
  if (from === to) return null;
  const first = name.trim().split(/\s+/)[0] || "They";
  const change = `Changing ${roleLabel(from)} → ${roleLabel(to)}`;
  if (to === "driver") return `${change} signs ${first} out. Next time they log in, they get the driver app.`;
  if (from === "driver") {
    return `${change} signs ${first} out, and their deliveries waiting for pickup go back to no driver. Next time they log in, they get the dashboard.`;
  }
  return `${change}: ${first} sees the ${roleLabel(to)} pages the next time the dashboard loads.`;
};

// Nigerian mobile numbers: 11 digits starting 0 (0803 444 8899), or +234.
export const phoneProblem = (phone) => {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "Enter their phone number";
  const local = digits.startsWith("234") ? `0${digits.slice(3)}` : digits;
  if (!/^0[789]\d{9}$/.test(local)) return "Enter an 11-digit mobile number, like 0803 444 8899";
  return null;
};

// "0803 444 8899" whatever spacing was typed.
export const tidyPhone = (phone) => {
  const digits = phone.replace(/\D/g, "");
  const local = digits.startsWith("234") ? `0${digits.slice(3)}` : digits;
  return local.length === 11 ? `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}` : phone.trim();
};
