// Plain rules for log in, activating an account and resetting a password,
// kept apart from the screens so they're easy to read and test.

// ── Phone numbers ───────────────────────────────────────────────────────
// Staff type their number without +234 (shown beside the box) and without
// the leading 0, like the customer app: "803 555 0101". Pasting
// "0803 555 0101" or "+234 803 555 0101" works too.

export const toNational = (text = "") => {
  let digits = String(text).replace(/\D/g, "");
  if (digits.startsWith("234") && digits.length > 10) digits = digits.slice(3);
  if (digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
};

// "8035550101" → "803 555 0101", for the box as the person types.
export const formatNational = (digits = "") =>
  [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)].filter(Boolean).join(" ");

// "8035550101" → "0803 555 0101", how numbers are written everywhere else.
export const formatLocal = (digits = "") =>
  digits.length === 10 ? `0${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}` : digits;

// Same rule as the customer app: 70, 71, 80, 81, 90 or 91, then 8 digits.
export const phoneError = (digits = "") => {
  if (!digits) return "Enter your phone number.";
  if (!/^[789][01]\d{8}$/.test(digits)) return "Enter a valid phone number, like 803 555 0101.";
  return null;
};

// ── Passwords ───────────────────────────────────────────────────────────
// Same rule as customer sign-up (see handoff/backend-handoff.md). The
// server must check it too; this is only so people see problems early.

export const PASSWORD_HINT = "At least 8 characters, with a capital letter, a symbol and no spaces.";

export const newPasswordError = (password = "") => {
  if (!password) return "Choose a password.";
  if (/\s/.test(password)) return "Leave out spaces.";
  if (password.length < 8) return "Use at least 8 characters.";
  if (!/[A-Z]/.test(password)) return "Add a capital letter.";
  if (!/[^A-Za-z0-9]/.test(password)) return "Add a symbol, like ! or #.";
  return null;
};

export const confirmError = (password, confirm) => {
  if (!confirm) return "Type the password again.";
  if (confirm !== password) return "The passwords don't match.";
  return null;
};

// ── SMS codes ───────────────────────────────────────────────────────────

export const CODE_LENGTH = 6;

export const toCode = (text = "") => String(text).replace(/\D/g, "").slice(0, CODE_LENGTH);

export const codeError = (code = "") => {
  if (!code) return "Enter the 6-digit code.";
  if (code.length !== CODE_LENGTH) return "The code has 6 digits.";
  return null;
};

// ── Wording ─────────────────────────────────────────────────────────────

// 3 → "3 more tries", 1 → "1 more try"
export const triesText = (count) => `${count} more ${count === 1 ? "try" : "tries"}`;

// 272000 → "4:32"
export const clockText = (ms) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

// For longer waits, rounded up: 40 minutes → "40 minutes", 19.5 hours →
// "20 hours"
export const waitText = (ms) => {
  const minutes = Math.max(1, Math.ceil(ms / 60000));
  if (minutes < 60) return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  const hours = Math.ceil(minutes / 60);
  return `${hours} ${hours === 1 ? "hour" : "hours"}`;
};
