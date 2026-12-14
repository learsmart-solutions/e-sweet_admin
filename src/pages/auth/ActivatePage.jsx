import React, { useRef, useState } from "react";
import { Link, navigate } from "../../lib/router";
import { AuthError, acceptInvite, inviteTokenFromUrl } from "../../lib/auth";
import { OfflineError } from "../../lib/request";
import { buttonStyles } from "../../components/buttonStyles";
import AuthLayout from "./AuthLayout";
import { Notice, PasswordField, TextField, textButtonClass } from "./fields";
import { PASSWORD_HINT, confirmError, newPasswordError } from "./authRules";

// Accept an invite (/staff/accept-invite#token=…). An admin invites an
// email on Team & roles and passes on the link; it lasts 48 hours, and a
// newer invite to the same email replaces it. The person sets their name
// and password (POST /api/staff/invites/accept), then logs in with the
// invited email. No Figma frames yet; it follows the log in card.

const NAME_MAX = 100;

const ActivatePage = () => {
  const [token] = useState(inviteTokenFromUrl);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({});
  // null | "invalid" | "offline" | "failed" | "done"
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const nameRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const found = {
      name: name.trim() ? null : "Enter your name, as the team should see it.",
      password: newPasswordError(password),
      confirm: confirmError(password, confirm),
    };
    setErrors(found);
    if (found.name) return nameRef.current?.focus();
    if (found.password) return passwordRef.current?.focus();
    if (found.confirm) return confirmRef.current?.focus();

    setBusy(true);
    setNotice(null);
    try {
      await acceptInvite({ token, name, password });
      setNotice("done");
    } catch (error) {
      setBusy(false);
      if (error instanceof AuthError && error.reason === "invite-invalid") setNotice("invalid");
      else if (error instanceof AuthError && error.reason === "email-taken") setNotice("taken");
      else if (error instanceof AuthError && error.reason === "invalid") {
        setErrors({ [error.field === "name" ? "name" : "password"]: error.message });
      } else setNotice(error instanceof OfflineError ? "offline" : "failed");
    }
  };

  if (!token || notice === "invalid" || notice === "taken") {
    return (
      <AuthLayout title="This invite doesn’t work" intro="">
        <Notice tone="error" title="Ask the Admin for a new invite">
          {notice === "taken"
            ? "This email already has an account. Log in with it, or ask the Admin if you’ve forgotten the password."
            : "The link is missing, already used, replaced by a newer invite, or more than 48 hours old."}
        </Notice>
        <Link to="/login" className={`${buttonStyles.red} w-full`}>
          Go to log in →
        </Link>
      </AuthLayout>
    );
  }

  if (notice === "done") {
    return (
      <AuthLayout title="You’re all set" intro="Your account is ready.">
        <Notice tone="info" title="Log in with the email you were invited with">
          Use the password you just chose.
        </Notice>
        <button type="button" onClick={() => navigate("/login", { replace: true })} className={`${buttonStyles.red} w-full`}>
          Go to log in →
        </button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Set up your account" intro="You’ve been invited to the e’sweet kitchen. Add your name and choose a password.">
      {notice === "offline" && (
        <Notice tone="error" title="No internet connection">
          Check your connection and try again.
        </Notice>
      )}
      {notice === "failed" && (
        <Notice tone="error" title="Couldn’t set up your account">
          Something went wrong on our side. Try again in a moment.
        </Notice>
      )}
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <TextField
          ref={nameRef}
          label="Your name"
          value={name}
          maxLength={NAME_MAX}
          autoComplete="name"
          onChange={(value) => {
            setName(value);
            setErrors((now) => ({ ...now, name: null }));
          }}
          error={errors.name}
          autoFocus
        />
        <PasswordField
          ref={passwordRef}
          label="New password"
          autoComplete="new-password"
          value={password}
          onChange={(value) => {
            setPassword(value);
            setErrors((now) => ({ ...now, password: null }));
          }}
          error={errors.password}
          hint={PASSWORD_HINT}
        />
        <PasswordField
          ref={confirmRef}
          label="Type it again"
          autoComplete="new-password"
          value={confirm}
          onChange={(value) => {
            setConfirm(value);
            setErrors((now) => ({ ...now, confirm: null }));
          }}
          error={errors.confirm}
        />
        <button type="submit" disabled={busy} className={`${buttonStyles.red} w-full`}>
          {busy ? "Saving…" : "Save and continue →"}
        </button>
      </form>
      <p className="text-center text-sm text-muted">
        Already set up?{" "}
        <Link to="/login" className={textButtonClass}>
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
};

export default ActivatePage;
