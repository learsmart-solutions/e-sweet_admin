import React, { useId, useState } from "react";
import { navigate } from "../../lib/router";
import { homeFor, signIn } from "../../lib/session";
import { OfflineError } from "../../lib/request";
import { AuthError, logIn } from "../../lib/auth";
import { SAMPLE_PASSWORD } from "../../data/accounts";
import { clockText, phoneError, toNational, triesText } from "../auth/authRules";
import { useCountdown } from "../auth/useCountdown";
import BrandLogo from "../../components/BrandLogo";
import { bigButton } from "./riderStyles";

// Figma "Rider · Log in" (455:14383), at /driver/login. Same account as the
// dashboard (lib/auth.js): same passwords, tries and 5-minute pause.
// Riders land straight on their deliveries; anyone else on their own home.
const fieldClass =
  "w-full rounded-[14px] border-[1.5px] border-ink bg-cream-light px-3.5 py-3 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-tomato";

const RiderLogIn = () => {
  const phoneId = useId();
  const passwordId = useId();
  const errorId = useId();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [lockedUntil, setLockedUntil] = useState(null);
  const lockLeft = useCountdown(lockedUntil);
  const locked = lockLeft > 0;

  const submit = async (event) => {
    event.preventDefault();
    if (busy || locked) return;
    const digits = toNational(phone);
    if (!phone.trim() || !password) {
      setError("Enter your phone number and password.");
      return;
    }
    if (phoneError(digits)) {
      setError(phoneError(digits));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const session = await logIn(digits, password);
      signIn(session);
      navigate(homeFor(session.role), { replace: true });
    } catch (caught) {
      setBusy(false);
      const reason = caught instanceof AuthError ? caught.reason : null;
      if (reason === "wrong-password") {
        setError(`That phone number and password don’t match. ${triesText(caught.triesLeft)}, then a 5-minute pause.`);
      } else if (reason === "locked") {
        setPassword("");
        setLockedUntil(caught.retryAt);
      } else if (reason === "not-active") {
        setPassword("");
        setError("Your account isn’t active yet. Open the link in your invite SMS to set a password.");
      } else if (caught instanceof OfflineError) setError("No internet. Try again when you have signal.");
      else setError("Couldn't log in. Try again.");
    }
  };

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-[430px] flex-col bg-cream">
      <form
        onSubmit={submit}
        noValidate
        className="flex flex-1 flex-col gap-[18px] px-6 pt-[60px] pb-8"
      >
        <BrandLogo />
        <h1 className="font-display text-[34px] font-extrabold">Rider log in</h1>
        <p className="leading-[22px] text-muted">
          Same login as the dashboard. You’ll go straight to your deliveries.
        </p>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={phoneId} className="text-[13px] font-bold">
            Phone number
          </label>
          <input
            id={phoneId}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(event) => {
              setPhone(event.target.value);
              setLockedUntil(null);
            }}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            className={fieldClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={passwordId} className="text-[13px] font-bold">
            Password
          </label>
          <input
            id={passwordId}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            className={fieldClass}
          />
        </div>
        {locked && (
          <p role="alert" className="text-sm font-semibold text-tomato">
            Too many tries. Try again in {clockText(lockLeft)}, or ask the Admin to reset your password.
          </p>
        )}
        {error && !locked && (
          <p id={errorId} role="alert" className="text-sm font-semibold text-tomato">
            {error}
          </p>
        )}
        <p className="rounded-xl bg-sand px-3 py-2 text-xs text-muted">
          Sample mode: use a sample rider’s number (Musa, 0800 000 0301) and the password {SAMPLE_PASSWORD}.
        </p>
        <div className="mt-auto flex flex-col gap-[18px] pt-4">
          <button type="submit" disabled={busy || locked} className={`${bigButton} bg-tomato text-cream-light`}>
            {busy ? "Logging in…" : "Log in →"}
          </button>
          <p className="text-center text-sm text-muted">
            Forgot password? Ask the Admin to reset it.
          </p>
        </div>
      </form>
    </main>
  );
};

export default RiderLogIn;
