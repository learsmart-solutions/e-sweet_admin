import { useSyncExternalStore } from "react";

// Who is signed in. Stand-in for the auth API: the session lives in
// localStorage until Olamide's backend issues real sessions (httpOnly
// cookies), at which point `useSession` reads the server's answer instead.
//
// session = { id, name, phone, role: "admin" | "staff" | "rider" }
// For riders, `id` is their rider id (used by the rider app).

export const ROLES = {
  admin: { label: "Admin", home: "/orders" },
  staff: { label: "Staff", home: "/orders" },
  rider: { label: "Rider", home: "/rider" },
};

// One login for every role; each lands on its own home (Figma: Admin log in).
export const homeFor = (role) => ROLES[role]?.home ?? "/login";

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
