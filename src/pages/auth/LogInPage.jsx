import React, { useRef, useState } from "react";
import { Link, navigate } from "../../lib/router";
import { homeFor, ROLES, signIn } from "../../lib/session";
import { AuthError, logIn } from "../../lib/auth";
import { OfflineError } from "../../lib/request";
import { ACCOUNTS, SAMPLE_PASSWORD } from "../../data/accounts";
import { buttonStyles } from "../../components/buttonStyles";
import AuthLayout from "./AuthLayout";
import { DevNote, Notice, PasswordField, PhoneField, textButtonClass } from "./fields";
import { clockText, phoneError, toNational, triesText } from "./authRules";
import { useCountdown } from "./useCountdown";

// Figma "Admin · Log in" (451:13159) with "Wrong password" (451:13736) and
// "Not activated" (451:13770). Staff log in with their phone number and
// password (decided 4 Dec); each role lands on its own home page.

const initialPhone = () => toNational(new URLSearchParams(window.location.search).get("phone") ?? "");

const LogInPage = () => {
  const [phone, setPhone] = useState(initialPhone);
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  // null | { kind: "not-active" | "locked" | "offline" | "failed", retryAt? }
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const phoneRef = useRef(null);
  const passwordRef = useRef(null);

  const lockLeft = useCountdown(notice?.kind === "locked" ? notice.retryAt : null);
  const locked = notice?.kind === "locked" && lockLeft > 0;
  const forgotLink = phone ? `/forgot-password?phone=${phone}` : "/forgot-password";

  const changePhone = (value) => {
    setPhone(value);
    setErrors((now) => ({ ...now, phone: null }));
    setNotice(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy || locked) return;

    const found = {
      phone: phoneError(phone),
      password: password ? null : "Enter your password.",
    };
    setErrors(found);
    if (found.phone) return phoneRef.current?.focus();
    if (found.password) return passwordRef.current?.focus();

    setBusy(true);
    setNotice(null);
    try {
      const session = await logIn(phone, password);
      signIn(session);
      navigate(homeFor(session.role), { replace: true });
    } catch (error) {
      setBusy(false);
      if (error instanceof AuthError && error.reason === "wrong-password") {
        setErrors({
          password: `That phone number and password don't match. ${triesText(error.triesLeft)}, then a 5-minute pause.`,
        });
        passwordRef.current?.select();
      } else if (error instanceof AuthError && error.reason === "locked") {
        setPassword("");
        setErrors({});
        setNotice({ kind: "locked", retryAt: error.retryAt });
      } else if (error instanceof AuthError && error.reason === "not-active") {
        setPassword("");
        setErrors({});
        setNotice({ kind: "not-active" });
      } else {
        setNotice({ kind: error instanceof OfflineError ? "offline" : "failed" });
      }
    }
  };

  const fillSample = (account) => {
    changePhone(account.phone);
    setPassword(account.status === "active" ? SAMPLE_PASSWORD : "anything");
    setErrors({});
  };

  return (
    <AuthLayout
      title="Log in to the kitchen"
      intro="One login for everyone. Admins and attendants land on Live orders, chefs on Kitchen orders and drivers on their deliveries."
    >
      {notice?.kind === "not-active" && (
        <Notice title="Your account isn’t active yet">
          Open the invite we sent by SMS, or ask the Admin to resend it.{" "}
          <Link
            to={`/activate?phone=${phone}`}
            className="font-bold text-tomato underline-offset-2 hover:underline"
          >
            Activate it now
          </Link>
        </Notice>
      )}
      {locked && (
        <Notice tone="error" title="Too many tries">
          Try again in {clockText(lockLeft)}, or{" "}
          <Link to={forgotLink} className="font-bold text-tomato underline-offset-2 hover:underline">
            reset your password
          </Link>
          .
        </Notice>
      )}
      {notice?.kind === "offline" && (
        <Notice tone="error" title="No internet connection">
          Check your connection and try again.
        </Notice>
      )}
      {notice?.kind === "failed" && (
        <Notice tone="error" title="Couldn’t log in">
          Something went wrong on our side. Try again in a moment.
        </Notice>
      )}

      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <PhoneField ref={phoneRef} value={phone} onChange={changePhone} error={errors.phone} autoFocus={!phone} />
        <PasswordField
          ref={passwordRef}
          value={password}
          onChange={(value) => {
            setPassword(value);
            setErrors((now) => ({ ...now, password: null }));
          }}
          error={errors.password}
          autoFocus={Boolean(phone)}
        />
        <div className="flex justify-end">
          <Link to={forgotLink} className={textButtonClass}>
            Forgot password?
          </Link>
        </div>
        <button type="submit" disabled={busy || locked} className={`${buttonStyles.red} w-full`}>
          {busy ? "Logging in…" : "Log in →"}
        </button>
      </form>

      <p className="text-center text-sm text-muted">
        Got an invite by SMS?{" "}
        <Link to="/activate" className={textButtonClass}>
          Activate your account
        </Link>
      </p>

      <DevNote>
        <p>Every active account’s password is {SAMPLE_PASSWORD}. Pick one to fill the form:</p>
        <ul className="mt-1.5 flex flex-wrap gap-1.5">
          {ACCOUNTS.map((account) => (
            <li key={account.id}>
              <button
                type="button"
                onClick={() => fillSample(account)}
                className="rounded-full border border-sand bg-cream px-2.5 py-1 font-semibold text-ink outline-none hover:border-ink focus-visible:ring-2 focus-visible:ring-tomato"
              >
                {account.name} · {ROLES[account.role].label}
                {account.status === "invited" ? " (invited)" : ""}
              </button>
            </li>
          ))}
        </ul>
      </DevNote>
    </AuthLayout>
  );
};

export default LogInPage;
