import React from "react";
import { AuthError, sendCode } from "../../lib/auth";
import SmsCodeFlow from "./SmsCodeFlow";

// Forgot password (/forgot-password): phone → 6-digit SMS code → new
// password → signed in (4 Dec brief). Codes last 15 minutes. The answer is
// the same whether or not the number has an account, so this page can't
// be used to find out who works here. No Figma frames yet; it follows the
// log in card.

const COPY = {
  title: "Reset your password",
  phoneIntro: "Enter your phone number and we’ll text you a 6-digit code.",
  phoneButton: "Send code →",
  codeIntro: (phoneText) =>
    `If ${phoneText} has an account, we’ve sent it a 6-digit code. It works for 15 minutes.`,
  passwordIntro: "Choose a new password. You’ll use it the next time you log in.",
  passwordButton: "Save and log in →",
  footer: "Remembered it?",
};

// A code was sent less than 30 seconds ago: carry on with that one.
const sendOrReuse = async (phone) => {
  try {
    return await sendCode(phone, "reset");
  } catch (error) {
    if (error instanceof AuthError && error.reason === "too-soon") return { resendAt: error.retryAt };
    throw error;
  }
};

const ForgotPasswordPage = () => (
  <SmsCodeFlow purpose="reset" copy={COPY} startWithPhone={sendOrReuse} />
);

export default ForgotPasswordPage;
