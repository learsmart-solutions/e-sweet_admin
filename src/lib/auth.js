import { ApiError, apiRequest } from "./request";

// Staff sign-in (backend: src/modules/identity/staff). Every role uses the
// same log in: email and password. There are no SMS codes and no
// self-service password reset: an admin invites each person by email
// (POST /staff/invites, see lib/api.js) and passes on the link, which
// opens /staff/accept-invite#token=… to set a name and password. Someone
// who forgets their password gets a new invite from an admin.
//
// The API sets the session cookie; nothing is stored here.

// reason: "wrong-password" | "locked" { retryAt } | "invite-invalid" |
// "email-taken" | "invalid" { field }
export class AuthError extends Error {
  constructor(reason, message, details = {}) {
    super(message ?? reason);
    this.name = "AuthError";
    this.reason = reason;
    Object.assign(this, details);
  }
}

// API error answers in the shape the auth pages read. Anything else
// (offline, the API down) is thrown as it is.
const toAuthError = (error) => {
  if (!(error instanceof ApiError)) return error;
  switch (error.code) {
    case "INVALID_CREDENTIALS":
      return new AuthError("wrong-password", error.message);
    case "RATE_LIMITED":
      return new AuthError("locked", error.message, {
        retryAt: error.retryAt ?? Date.now() + 5 * 60 * 1000,
      });
    case "INVITE_INVALID":
      return new AuthError("invite-invalid", error.message);
    case "EMAIL_TAKEN":
      return new AuthError("email-taken", error.message);
    case "VALIDATION_ERROR":
      return new AuthError("invalid", error.message, { field: error.field });
    default:
      return error;
  }
};

/** Signs in and resolves with the session ({ id, name, email, role }). */
export const logIn = async (email, password) => {
  try {
    await apiRequest("/staff/auth/sign-in", {
      method: "POST",
      body: { email: email.trim(), password },
    });
    const { staff } = await apiRequest("/staff/me");
    return { id: staff.id, name: staff.name, email: staff.email, role: staff.role };
  } catch (error) {
    throw toAuthError(error);
  }
};

/**
 * Accepts an invite: sets the name and password. It doesn't sign in, and
 * the answer doesn't name the invited email, so the page sends the person
 * to the log in.
 */
export const acceptInvite = async ({ token, name, password }) => {
  try {
    await apiRequest("/staff/invites/accept", {
      method: "POST",
      body: { token, name: name.trim(), password },
    });
  } catch (error) {
    throw toAuthError(error);
  }
};

// The invite link: /staff/accept-invite#token=… (the token is in the
// fragment so it never reaches a server log).
export const INVITE_PATH = "/staff/accept-invite";
export const inviteLink = (token) =>
  `${window.location.origin}${INVITE_PATH}#token=${encodeURIComponent(token)}`;

/** The token from the current URL's fragment, or "". */
export const inviteTokenFromUrl = () =>
  new URLSearchParams(window.location.hash.replace(/^#/, "")).get("token") ?? "";

export const emailError = (email = "") => {
  const value = email.trim();
  if (!value) return "Enter your email address.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "Enter an email address like name@example.com.";
  return null;
};
