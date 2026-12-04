import { simulateRequest } from "./request";
import { ACCOUNTS } from "../data/accounts";

// Stand-in auth API for staff (every role uses the same log in). Phone
// numbers are passed as national digits without the 0: "8035550101".
// Like api.js, each call waits a moment and throws OfflineError when the
// device is offline; state lives in memory until the page is reloaded.
//
// What the real API (Olamide) needs to do, and this file imitates:
// - POST /staff/login { phone, password }. After 3 wrong passwords for a
//   number, refuse that number for 5 minutes. Use one answer for "no such
//   number" and "wrong password", so the screen can't be used to find out
//   who works here. An invited account that hasn't set a password gets
//   NOT_ACTIVE (the Figma frame asks for it).
// - POST /staff/codes { phone, purpose: "activate" | "reset" } sends a
//   6-digit SMS code. Invite codes last 48 hours, reset codes 15 minutes;
//   a new code can be sent after 30 seconds. For "reset" always answer OK,
//   even for unknown numbers.
// - POST /staff/codes/check { phone, purpose, code }. 5 wrong codes and
//   that code stops working; the person sends a new one.
// - POST /staff/password { phone, purpose, code, password } sets the
//   password (and activates an invited account), ends other sessions and
//   signs in. The real one should swap the checked code for a short-lived
//   token instead of sending the code twice.
// - Admins get an authenticator app step later (decided 4 Dec).

const MINUTE = 60 * 1000;
export const MAX_PASSWORD_TRIES = 3;
export const LOCK_MS = 5 * MINUTE;
export const MAX_CODE_TRIES = 5;
export const RESEND_MS = 30 * 1000;
const CODE_LIFETIME = { activate: 48 * 60 * MINUTE, reset: 15 * MINUTE };

// reason: "wrong-password" { triesLeft } | "locked" { retryAt } |
// "not-active" | "no-invite" | "already-active" | "too-soon" { retryAt } |
// "wrong-code" { triesLeft } | "expired" | "too-many-codes" | "no-code"
export class AuthError extends Error {
  constructor(reason, details = {}) {
    super(reason);
    this.name = "AuthError";
    this.reason = reason;
    Object.assign(this, details);
  }
}

const accounts = structuredClone(ACCOUNTS);
const failures = new Map(); // phone → { count, lockedUntil }
const codes = new Map(); // `${purpose}:${phone}` → { code, sentAt, expiresAt, tries }

const findAccount = (phone) => accounts.find((account) => account.phone === phone);
// `id` is the team member's or rider's id; the driver app (PR #6) reads a
// driver's deliveries with it.
const sessionFor = (account) => ({
  id: account.id,
  name: account.name,
  phone: `0${account.phone}`,
  role: account.role,
});
const newCode = () => String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0");

const issueCode = (phone, purpose, sentAt = Date.now()) => {
  const entry = { code: newCode(), sentAt, expiresAt: sentAt + CODE_LIFETIME[purpose], tries: 0 };
  codes.set(`${purpose}:${phone}`, entry);
  return entry;
};

// Invited people already got their first code in the invite SMS.
accounts
  .filter((account) => account.status === "invited")
  .forEach((account) => issueCode(account.phone, "activate", account.invitedAt));

export const logIn = (phone, password) =>
  simulateRequest(() => {
    const now = Date.now();
    const record = failures.get(phone) ?? { count: 0, lockedUntil: 0 };
    if (record.lockedUntil > now) throw new AuthError("locked", { retryAt: record.lockedUntil });

    const account = findAccount(phone);
    if (account?.status === "invited") throw new AuthError("not-active");
    if (account && account.password === password) {
      failures.delete(phone);
      return sessionFor(account);
    }

    const count = record.lockedUntil ? 1 : record.count + 1;
    if (count >= MAX_PASSWORD_TRIES) {
      failures.set(phone, { count: 0, lockedUntil: now + LOCK_MS });
      throw new AuthError("locked", { retryAt: now + LOCK_MS });
    }
    failures.set(phone, { count, lockedUntil: 0 });
    throw new AuthError("wrong-password", { triesLeft: MAX_PASSWORD_TRIES - count });
  }, 600);

// Sends a new code. Returns { resendAt }: when another can be sent.
export const sendCode = (phone, purpose) =>
  simulateRequest(() => {
    const now = Date.now();
    const account = findAccount(phone);
    if (purpose === "activate") {
      if (!account) throw new AuthError("no-invite");
      if (account.status === "active") throw new AuthError("already-active");
    }
    const previous = codes.get(`${purpose}:${phone}`);
    if (previous && now - previous.sentAt < RESEND_MS) {
      throw new AuthError("too-soon", { retryAt: previous.sentAt + RESEND_MS });
    }
    // Unknown numbers get the same answer for resets, but no SMS.
    if (account) issueCode(phone, purpose, now);
    return { resendAt: now + RESEND_MS };
  }, 500);

const checkEntry = (phone, purpose, code) => {
  const entry = codes.get(`${purpose}:${phone}`);
  if (!entry) throw new AuthError("no-code");
  if (entry.tries >= MAX_CODE_TRIES) throw new AuthError("too-many-codes");
  if (Date.now() > entry.expiresAt) throw new AuthError("expired");
  if (entry.code !== code) {
    entry.tries += 1;
    if (entry.tries >= MAX_CODE_TRIES) throw new AuthError("too-many-codes");
    throw new AuthError("wrong-code", { triesLeft: MAX_CODE_TRIES - entry.tries });
  }
};

// For activation: tells the page whether the number has an invite, and
// when the code it holds can be resent. Returns { resendAt }.
export const findInvite = (phone) =>
  simulateRequest(() => {
    const account = findAccount(phone);
    if (!account) throw new AuthError("no-invite");
    if (account.status === "active") throw new AuthError("already-active");
    const entry = codes.get(`activate:${phone}`);
    return { resendAt: (entry?.sentAt ?? 0) + RESEND_MS };
  }, 400);

export const checkCode = (phone, purpose, code) =>
  simulateRequest(() => {
    checkEntry(phone, purpose, code);
    return true;
  }, 500);

// Sets the password and signs in. Returns the session.
export const setPassword = (phone, purpose, code, password) =>
  simulateRequest(() => {
    checkEntry(phone, purpose, code);
    const account = findAccount(phone);
    if (!account) throw new AuthError("no-code");
    account.password = password;
    account.status = "active";
    account.invitedAt = null;
    codes.delete(`${purpose}:${phone}`);
    failures.delete(phone);
    return sessionFor(account);
  }, 600);

// Development only: the code "sent" to a number, so the flows can be tried
// without SMS. Returns null for numbers without a code.
export const peekSampleCode = (phone, purpose) =>
  import.meta.env.DEV ? (codes.get(`${purpose}:${phone}`)?.code ?? null) : null;
