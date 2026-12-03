// Shared pieces for the stand-in requests (fetchReferral, fetchOrders) used
// until the API exists. They take a moment and fail when the device is
// offline, like the real requests will, so loading and no-internet screens
// behave the same once the API is wired in.

export class OfflineError extends Error {
  constructor() {
    super("No internet connection");
    this.name = "OfflineError";
  }
}

export const isOffline = () =>
  typeof navigator !== "undefined" && navigator.onLine === false;

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Waits `delayMs`, then runs `load`. Throws OfflineError when the device is
// offline before or after the wait.
export const simulateRequest = async (load, delayMs = 700) => {
  if (isOffline()) throw new OfflineError();
  await wait(delayMs);
  if (isOffline()) throw new OfflineError();
  return load();
};
