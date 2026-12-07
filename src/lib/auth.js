import { simulateRequest } from "./request";
import { ACCOUNTS } from "../data/accounts";
import { markJoined, personById, personByPhone } from "./api";

// Stand-in auth API for staff (every role uses the same log in). Phone
// numbers are passed as national digits without the 0: "8035550101".
// Like api.js, each call waits a moment and throws OfflineError when the
// device is offline; state lives in memory until the page is reloaded.
//
// What the real API (Olamide) needs to do, and this file imitates:
// - Answers never reveal whether a number has an account. Unknown numbers,
//   invited accounts and active ones get the same answers, timing and try
//   counting, except on the invite page, which has to say whether there's
//   an invite.
// - POST /staff/login { phone, password }. After 3 wrong passwords for a
//   number, refuse that number for 5 minutes. Use one answer for "no such
//   number" and "wrong password", and count the try the same way for
//   every number. Only after the right password, answer NOT_ACTIVE for an
//   account that can't log in (the Figma frame asks for it); an invited
//   account has no password yet, so it gets the wrong-password answer.
//   Removed or deactivated accounts can't log in, and removing someone or
//   changing their role ends their sessions.
// - POST /staff/codes { phone, purpose: "activate" | "reset" } sends a
//   6-digit SMS code. Invite codes last 48 hours, reset codes 15 minutes;
//   a new code can be sent after 30 seconds. For "reset" always answer OK,
//   but only text active accounts: unknown numbers and invited accounts
//   get no SMS (an expired invite needs a new invite, not a reset). Keep a
//   code record for them anyway, so checking a code answers the same.
// - Limits per number, whatever the purpose and whether or not it has an
//   account: at most 5 codes sent an hour (then SEND_LIMIT until the
//   oldest is an hour old), and 10 wrong codes a day (then CODE_LIMIT: no
//   codes are sent or checked until 24 hours after the first wrong one).
// - POST /staff/codes/check { phone, purpose, code }. 5 wrong codes and
//   that code stops working; the person sends a new one.
// - POST /staff/password { phone, purpose, code, password } sets the
//   password (and activates an invited account), ends other sessions and
//   signs in. "reset" only works for active accounts, "activate" only for
//   invited ones. The real one should swap the checked code for a
//   short-lived token instead of sending the code twice.
// - Admins get an authenticator app step later (decided 4 Dec).
//
// Who can log in comes from the team list in api.js, which the Team &
// roles page edits: removed people can't log in, invited ones activate
// with the code from their invite SMS, and changing someone's role or
// removing them ends their session (see isSessionCurrent). Drivers use the
// same log in from /driver/login. This file only keeps the passwords, by
// phone number; ACCOUNTS seeds the sample ones.

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
export const MAX_PASSWORD_TRIES = 3;
export const LOCK_MS = 5 * MINUTE;
export const MAX_CODE_TRIES = 5;
export const RESEND_MS = 30 * 1000;
export const MAX_CODES_PER_HOUR = 5;
export const MAX_WRONG_CODES_PER_DAY = 10;
const CODE_LIFETIME = { activate: 48 * HOUR, reset: 15 * MINUTE };

// reason: "wrong-password" { triesLeft } | "locked" { retryAt } |
// "not-active" | "no-invite" | "already-active" | "too-soon" { retryAt } |
// "wrong-code" { triesLeft } | "expired" | "too-many-codes" | "no-code" |
// "send-limit" { retryAt } | "code-limit" { retryAt }
export class AuthError extends Error {
  constructor(reason, details = {}) {
    super(reason);
    this.name = "AuthError";
    this.reason = reason;
    Object.assign(this, details);
  }
}

// phone → { password, invitedAt }. A new number or new invite starts
// with no password; changing someone's number leaves them to reset it.
const logins = new Map(
  ACCOUNTS.map((account) => [account.phone, { password: account.password, invitedAt: account.invitedAt }]),
);
const failures = new Map(); // phone → { count, lockedUntil }
const codes = new Map(); // `${purpose}:${phone}` → { code, sentAt, expiresAt, tries }
const sends = new Map(); // phone → times codes were sent, oldest first
const wrongCodes = new Map(); // phone → { count, since }

// `id` is the team member's or rider's id; the driver app (PR #6) reads a
// driver's deliveries with it.
const sessionFor = (account) => ({
  id: account.id,
  name: account.name,
  phone: `0${account.phone}`,
  role: account.role,
});
const newCode = () => String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0");

// texted: false keeps a record that no code matches, for numbers that get
// no SMS, so checking a code answers the same as for a real one.
const issueCode = (phone, purpose, sentAt = Date.now(), texted = true) => {
  const entry = {
    code: texted ? newCode() : null,
    sentAt,
    expiresAt: sentAt + CODE_LIFETIME[purpose],
    tries: 0,
  };
  codes.set(`${purpose}:${phone}`, entry);
  return entry;
};

// Throws "code-limit" while the number has had too many wrong codes today.
const checkCodeLimit = (phone, now) => {
  const record = wrongCodes.get(phone);
  if (!record) return;
  if (now - record.since >= DAY) wrongCodes.delete(phone);
  else if (record.count >= MAX_WRONG_CODES_PER_DAY) {
    throw new AuthError("code-limit", { retryAt: record.since + DAY });
  }
};

// Invited people already got their first code in the invite SMS.
ACCOUNTS.filter((account) => account.status === "invited").forEach((account) =>
  issueCode(account.phone, "activate", account.invitedAt),
);

// The account for a number, from the team list, or undefined.
// account = { id, name, role, phone, status: "active" | "invited", password }
const findAccount = (phone) => {
  const person = personByPhone(phone);
  if (!person) return undefined;
  const invited = person.status === "Invited";
  let login = logins.get(phone);
  if (invited && !login?.invitedAt) {
    // Invited on Team & roles since the page loaded (or invited again):
    // their invite SMS carries the first code.
    login = { password: null, invitedAt: Date.now() };
    logins.set(phone, login);
    issueCode(phone, "activate", login.invitedAt);
  }
  return {
    id: person.id,
    name: person.name,
    role: person.role,
    phone,
    status: invited ? "invited" : "active",
    password: invited ? null : (login?.password ?? null),
  };
};

// False once the signed-in person has been removed, given another role
// or no longer has an active account. The real API ends those sessions
// itself; the app signs them out when this turns false.
export const isSessionCurrent = (session) => {
  const person = personById(session.id);
  return Boolean(person && person.role === session.role && person.status === "Active");
};

export const logIn = (phone, password) =>
  simulateRequest(() => {
    const now = Date.now();
    const record = failures.get(phone) ?? { count: 0, lockedUntil: 0 };
    if (record.lockedUntil > now) throw new AuthError("locked", { retryAt: record.lockedUntil });

    const account = findAccount(phone);
    if (account?.password && account.password === password) {
      failures.delete(phone);
      if (account.status !== "active") throw new AuthError("not-active");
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
    checkCodeLimit(phone, now);
    const previous = codes.get(`${purpose}:${phone}`);
    if (previous && now - previous.sentAt < RESEND_MS) {
      throw new AuthError("too-soon", { retryAt: previous.sentAt + RESEND_MS });
    }
    const recent = (sends.get(phone) ?? []).filter((sentAt) => now - sentAt < HOUR);
    if (recent.length >= MAX_CODES_PER_HOUR) {
      throw new AuthError("send-limit", { retryAt: recent[0] + HOUR });
    }
    sends.set(phone, [...recent, now]);
    // Resets only text active accounts. Unknown numbers and invited
    // accounts get the same answer and a code record, but no SMS.
    const texted = purpose === "activate" || account?.status === "active";
    issueCode(phone, purpose, now, texted);
    return { resendAt: now + RESEND_MS };
  }, 500);

const checkEntry = (phone, purpose, code) => {
  const now = Date.now();
  checkCodeLimit(phone, now);
  const entry = codes.get(`${purpose}:${phone}`);
  if (!entry) throw new AuthError("no-code");
  if (entry.tries >= MAX_CODE_TRIES) throw new AuthError("too-many-codes");
  if (now > entry.expiresAt) throw new AuthError("expired");
  if (entry.code !== code) {
    entry.tries += 1;
    const record = wrongCodes.get(phone) ?? { count: 0, since: now };
    record.count += 1;
    wrongCodes.set(phone, record);
    if (record.count >= MAX_WRONG_CODES_PER_DAY) {
      throw new AuthError("code-limit", { retryAt: record.since + DAY });
    }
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
    // Resets are for active accounts only, so a reset can't stand in for
    // an expired invite. (Codes for anyone else never match anyway.)
    const allowed = purpose === "reset" ? "active" : "invited";
    if (account?.status !== allowed) throw new AuthError("no-code");
    logins.set(phone, { password, invitedAt: null });
    if (purpose === "activate") markJoined(account.id);
    codes.delete(`${purpose}:${phone}`);
    failures.delete(phone);
    wrongCodes.delete(phone);
    return sessionFor(account);
  }, 600);

// Development only: the code "sent" to a number, so the flows can be tried
// without SMS. Returns null for numbers without a code (or not texted one).
export const peekSampleCode = (phone, purpose) =>
  import.meta.env.DEV ? (codes.get(`${purpose}:${phone}`)?.code ?? null) : null;
