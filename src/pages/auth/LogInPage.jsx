import React, { useRef, useState } from "react";
import { Link, navigate } from "../../lib/router";
import { homeFor, signIn } from "../../lib/session";
import { AuthError, emailError, logIn } from "../../lib/auth";
import { OfflineError } from "../../lib/request";
import { buttonStyles } from "../../components/buttonStyles";
import AuthLayout from "./AuthLayout";
import { EmailField, Notice, PasswordField, textButtonClass } from "./fields";
import { clockText } from "./authRules";
import { useCountdown } from "./useCountdown";

// Figma "Admin · Log in" (451:13159) with "Wrong password" (451:13736).
// Staff log in with the email they were invited with and their password
// (POST /api/staff/auth/sign-in); each role lands on its own home page.
// Too many wrong tries for an email (or from one network) and the API
// pauses it for a while (RATE_LIMITED, with Retry-After).

const LogInPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  // null | { kind: "locked" | "offline" | "failed", retryAt? }
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const lockLeft = useCountdown(notice?.kind === "locked" ? notice.retryAt : null);
  const locked = notice?.kind === "locked" && lockLeft > 0;

  const submit = async (event) => {
    event.preventDefault();
    if (busy || locked) return;

    const found = {
      email: emailError(email),
      password: password ? null : "Enter your password.",
    };
    setErrors(found);
    if (found.email) return emailRef.current?.focus();
    if (found.password) return passwordRef.current?.focus();

    setBusy(true);
    setNotice(null);
    try {
      const session = await logIn(email, password);
      signIn(session);
      navigate(homeFor(session.role), { replace: true });
    } catch (error) {
      setBusy(false);
      if (error instanceof AuthError && error.reason === "wrong-password") {
        setErrors({ password: "That email and password don't match." });
        passwordRef.current?.select();
      } else if (error instanceof AuthError && error.reason === "locked") {
        setPassword("");
        setErrors({});
        setNotice({ kind: "locked", retryAt: error.retryAt });
      } else if (error instanceof AuthError && error.reason === "invalid") {
        setErrors({ [error.field === "password" ? "password" : "email"]: error.message });
      } else {
        setNotice({ kind: error instanceof OfflineError ? "offline" : "failed" });
      }
    }
  };

  return (
    <AuthLayout
      title="Log in to the kitchen"
      intro="One login for everyone. Admins and attendants land on Live orders, chefs on Kitchen orders and drivers on their deliveries."
    >
      {locked && (
        <Notice tone="error" title="Too many tries">
          Try again in {clockText(lockLeft)}. If you’ve forgotten your password, ask the Admin for a new invite.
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
        <EmailField
          ref={emailRef}
          value={email}
          onChange={(value) => {
            setEmail(value);
            setErrors((now) => ({ ...now, email: null }));
            setNotice(null);
          }}
          error={errors.email}
          autoFocus
        />
        <PasswordField
          ref={passwordRef}
          value={password}
          onChange={(value) => {
            setPassword(value);
            setErrors((now) => ({ ...now, password: null }));
          }}
          error={errors.password}
        />
        <div className="flex justify-end">
          <Link to="/forgot-password" className={textButtonClass}>
            Forgot password?
          </Link>
        </div>
        <button type="submit" disabled={busy || locked} className={`${buttonStyles.red} w-full`}>
          {busy ? "Logging in…" : "Log in →"}
        </button>
      </form>

      <p className="text-center text-sm text-muted">
        New here? Open the invite link the Admin sent you to set your password.
      </p>
    </AuthLayout>
  );
};

export default LogInPage;
