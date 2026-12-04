import React from "react";
import { AuthError, findInvite } from "../../lib/auth";
import SmsCodeFlow from "./SmsCodeFlow";

// Activate account (/activate): an invited team member opens the SMS
// invite, which links here with their number (/activate?phone=8035550101)
// and carries a 6-digit code. They enter the code, choose a password and
// are signed in. Invites last 48 hours; "Resend code" sends a new one.
// No Figma frames yet: the designers are drawing them from the 4 Dec brief,
// so this follows the log in card.

const COPY = {
  title: "Activate your account",
  phoneIntro: "Enter the phone number the Admin invited. We’ll check for your invite.",
  phoneButton: "Continue →",
  codeIntro: (phoneText) =>
    `Enter the 6-digit code from the invite we sent to ${phoneText}. Invite codes last 48 hours.`,
  passwordIntro: "Last step: choose the password you’ll log in with.",
  passwordButton: "Activate and log in →",
  footer: "Already active?",
};

const phoneErrorFor = (error) => {
  if (!(error instanceof AuthError)) return null;
  if (error.reason === "no-invite") {
    return "We can’t find an invite for this number. Ask the Admin to invite you.";
  }
  if (error.reason === "already-active") {
    return "This account is already active. Log in, or reset your password if you’ve forgotten it.";
  }
  return null;
};

const ActivatePage = () => (
  <SmsCodeFlow
    purpose="activate"
    copy={COPY}
    startWithPhone={findInvite}
    phoneErrorFor={phoneErrorFor}
    startAtCode
  />
);

export default ActivatePage;
