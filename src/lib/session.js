import { useSyncExternalStore } from "react";
import { ApiError, OfflineError, apiRequest, setSignedOutHandler } from "./request";
import { resetStaffData } from "./api";

// Who is signed in. The API keeps the staff session in an httpOnly cookie
// (12 hours, or 1 hour idle), so the app asks GET /staff/me when it opens
// and after signing in, and forgets the session on sign out or on any 401.
//
// session = { id, name, email, role: "admin" | "attendant" | "chef" | "driver" }
//
// Roles: attendants run the counter and live orders and send each order to
// the kitchen; chefs see the kitchen and mark orders ready; drivers only
// use the driver app. `homeName` is how "Back to …" buttons name the
// role's home page.

export const ROLES = {
  admin: { label: "Admin", home: "/orders", homeName: "live orders" },
  attendant: { label: "Attendant", home: "/orders", homeName: "live orders" },
  chef: { label: "Chef", home: "/kitchen", homeName: "kitchen orders" },
  driver: { label: "Driver", home: "/driver", homeName: "your deliveries" },
};

// One login for every role; each lands on its own home.
export const homeFor = (role) => ROLES[role]?.home ?? "/login";
export const homeNameFor = (role) => ROLES[role]?.homeName ?? "the dashboard";

// status: "checking" (asking /staff/me), "ready" (session is the answer,
// null when signed out) or "offline" (couldn't ask: no internet, or the
// API is down).
let state = { status: "checking", session: null };
const listeners = new Set();

const setState = (next) => {
  state = next;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const getSnapshot = () => state;

const toSession = (staff) =>
  staff && ROLES[staff.role]
    ? { id: staff.id, name: staff.name, email: staff.email, role: staff.role }
    : null;

/** Asks the API who is signed in. Resolves with the session or null. */
export const checkSession = async () => {
  if (state.status !== "ready") setState({ status: "checking", session: state.session });
  try {
    const { staff } = await apiRequest("/staff/me");
    setState({ status: "ready", session: toSession(staff) });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      setState({ status: "ready", session: null });
    } else {
      setState({ status: error instanceof OfflineError ? "offline" : "error", session: null });
    }
  }
  return state.session;
};

// Any 401 from the API means the session has ended: back to the log in.
setSignedOutHandler(() => {
  if (!state.session) return;
  resetStaffData();
  setState({ status: "ready", session: null });
});

if (typeof window !== "undefined") checkSession();

/** { status, session } for App, which waits while the session is checked. */
export const useSessionState = () => useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

/** The signed-in staff member, or null. */
export const useSession = () => useSessionState().session;

/** After a successful log in (lib/auth.js logIn). */
export const signIn = (session) => {
  resetStaffData();
  setState({ status: "ready", session });
};

/** Ends the session on the server too. The screen moves on straight away. */
export const signOut = () => {
  resetStaffData();
  setState({ status: "ready", session: null });
  apiRequest("/staff/auth/sign-out", { method: "POST" }).catch(() => {});
};

// "Heritage A." → "H"
export const initialOf = (name = "") => name.trim().charAt(0).toUpperCase();
