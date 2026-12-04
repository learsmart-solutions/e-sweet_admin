import { useSyncExternalStore } from "react";

// Who is signed in. Stand-in for the auth API: the session lives in
// localStorage until Olamide's backend issues real sessions (httpOnly
// cookies), at which point `useSession` reads the server's answer instead.
//
// session = { id, name, phone, role: "admin" | "attendant" | "chef" | "driver" }
// For drivers, `id` is their rider id (riders in the data and API; the
// driver app reads its deliveries with it).
//
// Roles as settled on 4 Dec: attendants run the counter and live orders and
// send each order to the kitchen; chefs see the kitchen and the menu and
// mark orders ready; drivers only use the driver app. `homeName` is how
// "Back to …" buttons name the role's home page.

export const ROLES = {
  admin: { label: "Admin", home: "/orders", homeName: "live orders" },
  attendant: { label: "Attendant", home: "/orders", homeName: "live orders" },
  chef: { label: "Chef", home: "/kitchen", homeName: "kitchen orders" },
  driver: { label: "Driver", home: "/driver", homeName: "your deliveries" },
};

// One login for every role; each lands on its own home (Figma: Admin log in).
export const homeFor = (role) => ROLES[role]?.home ?? "/login";
export const homeNameFor = (role) => ROLES[role]?.homeName ?? "the dashboard";

const STORAGE_KEY = "esweet-admin-session";

// When storage is blocked (some private windows) the session is kept in
// memory instead, so it lasts until the page is closed.
let storageOk = true;
let memoryRaw = null;

const readRaw = () => {
  if (typeof window === "undefined") return null;
  if (!storageOk) return memoryRaw;
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    storageOk = false;
    return memoryRaw;
  }
};

const parse = (raw) => {
  try {
    const session = JSON.parse(raw);
    return session && ROLES[session.role] ? session : null;
  } catch {
    return null;
  }
};

// useSyncExternalStore needs the same object back until the session
// changes, so the parsed value is cached against the raw string.
let cachedRaw;
let cachedSession = null;
const getSnapshot = () => {
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSession = parse(raw);
  }
  return cachedSession;
};

const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());

const subscribe = (onChange) => {
  listeners.add(onChange);
  // Signing in or out in another tab updates this one too.
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
};

export const useSession = () =>
  useSyncExternalStore(subscribe, getSnapshot, () => null);

export const signIn = (session) => {
  const raw = JSON.stringify(session);
  memoryRaw = raw;
  try {
    window.localStorage.setItem(STORAGE_KEY, raw);
  } catch {
    storageOk = false;
  }
  emit();
};

export const signOut = () => {
  memoryRaw = null;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    storageOk = false;
  }
  emit();
};

// "Heritage A." → "H"
export const initialOf = (name = "") => name.trim().charAt(0).toUpperCase();
