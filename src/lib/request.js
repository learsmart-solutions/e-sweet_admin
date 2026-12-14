// Requests to the e'sweet API (e-sweet-backend). Every call goes to /api on
// this site: deployed, the app's Worker forwards it to the API Worker; in
// `npm run dev`, Vite's proxy sends it to staging (vite.config.js). The
// staff session is an httpOnly cookie the API sets, so nothing here holds
// a token.
//
// Amounts arrive in kobo (₦1,500 is 150000). Pages work in naira, so
// lib/api.js turns them over with nairaFromKobo.

export class OfflineError extends Error {
  constructor() {
    super("No internet connection");
    this.name = "OfflineError";
  }
}

// An error answer from the API: { code, message, field }. `message` is safe
// to show as it is; `field` names the request field to blame, or null.
// `retryAt` (ms) comes from Retry-After on RATE_LIMITED answers.
export class ApiError extends Error {
  constructor(status, { code = "INTERNAL_ERROR", message, field = null, requestId = null } = {}, retryAt = null) {
    super(message || "Something went wrong. Try again in a moment.");
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.field = field;
    this.requestId = requestId;
    this.retryAt = retryAt;
  }
}

export const isOffline = () =>
  typeof navigator !== "undefined" && navigator.onLine === false;

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Returned by apiRequest when the API answers 304 Not Modified (the kitchen
// board's `since` poll).
export const NOT_MODIFIED = Symbol("not-modified");

// Called on every 401 UNAUTHENTICATED (the session ended: 12 hours, an hour
// idle, signed out elsewhere, or removed). lib/session.js sets it.
let onSignedOut = () => {};
export const setSignedOutHandler = (handler) => {
  onSignedOut = handler;
};

/**
 * apiRequest("/staff/me"), apiRequest("/kitchen/orders/ES-1/accept", { method: "POST" }).
 * Resolves with the JSON body (null for 204, NOT_MODIFIED for 304). Throws
 * OfflineError when the device is offline or the API can't be reached, and
 * ApiError for an error answer.
 */
export const apiRequest = async (path, { method = "GET", body, headers = {}, signal } = {}) => {
  if (isOffline()) throw new OfflineError();
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      signal,
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new OfflineError();
  }

  if (response.status === 304) return NOT_MODIFIED;
  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);
  if (response.ok) return data;

  // A gateway error with no JSON body: the API itself couldn't be reached.
  if (!data?.error && response.status >= 502) throw new OfflineError();

  const retryAfter = Number(response.headers.get("Retry-After"));
  const error = new ApiError(
    response.status,
    data?.error,
    retryAfter > 0 ? Date.now() + retryAfter * 1000 : null,
  );
  // A wrong password is a 401 too (INVALID_CREDENTIALS), but not a session ending.
  if (response.status === 401 && error.code === "UNAUTHENTICATED") onSignedOut();
  throw error;
};

/**
 * A new Idempotency-Key. Each call makes a fresh one; nothing retries with
 * the same key. (A failed walk-in payment is retried on the same order, so
 * a retry doesn't make a second one; see createWalkInOrder.)
 */
export const newIdempotencyKey = () => {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

// Stand-in requests, for the pages the API doesn't serve yet (customers,
// sales history, the team list, driver locations). They take a moment and
// fail when the device is offline, like the real ones.
export const simulateRequest = async (load, delayMs = 700) => {
  if (isOffline()) throw new OfflineError();
  await wait(delayMs);
  if (isOffline()) throw new OfflineError();
  return load();
};

export const nairaFromKobo = (kobo) => Number(kobo || 0) / 100;
export const koboFromNaira = (naira) => Math.round(Number(naira || 0) * 100);
