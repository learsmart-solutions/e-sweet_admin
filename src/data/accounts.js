import { RIDERS, TEAM } from "./people";

// Sample staff accounts for the stand-in log in (src/lib/auth.js). Made-up
// people from people.js; every active account uses SAMPLE_PASSWORD. These
// are test values for this dashboard only. The real accounts and their
// passwords live on the server. The stand-in log in needs them, so they
// (and SAMPLE_PASSWORD) are in every build, previews included, until the
// real API replaces auth.js; that's harmless, as there's no real data.
//
// status: "active" (can log in) | "invited" (got the SMS invite, hasn't set
// a password yet). invitedHoursAgo sets how old the invite code is:
// invite codes last 48 hours, so Yusuf's has expired and he needs a new one.

export const SAMPLE_PASSWORD = "Kitchen#2026";

const HOUR = 60 * 60 * 1000;

const digitsOf = (phone) => phone.replace(/\D/g, "").replace(/^0/, "");

const INVITES = {
  "t-kola": { invitedHoursAgo: 2 },
  "r-yusuf": { invitedHoursAgo: 72 },
};

export const ACCOUNTS = [
  ...TEAM.map((person) => ({ id: person.id, name: person.name, role: person.role, phone: person.phone })),
  ...RIDERS.map((rider) => ({ id: rider.id, name: rider.name, role: "driver", phone: rider.phone })),
].map((person) => {
  const invite = INVITES[person.id];
  return {
    ...person,
    phone: digitsOf(person.phone),
    status: invite ? "invited" : "active",
    password: invite ? null : SAMPLE_PASSWORD,
    invitedAt: invite ? Date.now() - invite.invitedHoursAgo * HOUR : null,
  };
});
