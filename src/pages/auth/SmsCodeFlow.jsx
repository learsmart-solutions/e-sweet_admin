import React, { useEffect, useRef, useState } from "react";
import { Link, navigate } from "../../lib/router";
import { homeFor, signIn } from "../../lib/session";
import { AuthError, checkCode, peekSampleCode, sendCode, setPassword } from "../../lib/auth";
import { OfflineError } from "../../lib/request";
import { buttonStyles } from "../../components/buttonStyles";
import AuthLayout from "./AuthLayout";
import { CodeField, DevNote, Notice, PasswordField, PhoneField, textButtonClass } from "./fields";
import {
  PASSWORD_HINT,
  clockText,
  codeError,
  confirmError,
  formatLocal,
  newPasswordError,
  phoneError,
  toNational,
  triesText,
  waitText,
} from "./authRules";
import { useCountdown } from "./useCountdown";

// The three steps shared by Activate account and Forgot password (brief,
// 4 Dec): phone number → 6-digit SMS code → new password → signed in.
// ActivatePage and ForgotPasswordPage pass the words and what the phone
// step does; see them for the details.
//
// copy: { title, phoneIntro, phoneButton, codeIntro(phoneText),
//         passwordIntro, passwordButton, footer }
// startWithPhone(phone): resolves to { resendAt } when the code step can
//   start, or throws an AuthError the phone step shows (see phoneErrorFor).

const NETWORK_MESSAGE = "No internet connection. Check it and try again.";
const FAILED_MESSAGE = "Something went wrong on our side. Try again in a moment.";

const isAuth = (error, reason) => error instanceof AuthError && error.reason === reason;

// The limits per number (see auth.js), shown under whichever box is open.
const limitProblem = (error) => {
  const wait = () => waitText(error.retryAt - Date.now());
  if (isAuth(error, "send-limit")) {
    return `We’ve sent too many codes to this number. Try again in ${wait()}.`;
  }
  if (isAuth(error, "code-limit")) {
    return `Too many wrong codes today, so this number is paused. Try again in ${wait()}, or ask the Admin for help.`;
  }
  return null;
};

// Problems with the code, shown under the code box.
const codeProblem = (error) => {
  if (isAuth(error, "wrong-code")) return `That code isn’t right. ${triesText(error.triesLeft)}.`;
  if (isAuth(error, "expired")) return "This code has expired. Send a new one below.";
  if (isAuth(error, "too-many-codes")) return "Too many wrong codes. Send a new one below.";
  if (isAuth(error, "no-code")) return "There’s no code for this number yet. Send one below.";
  return limitProblem(error);
};

// The number from the link (?phone=8035550101), if there is a valid one.
const phoneFromLink = () => {
  const phone = toNational(new URLSearchParams(window.location.search).get("phone") ?? "");
  return phoneError(phone) ? "" : phone;
};

// startAtCode: skip the phone step when the link has the number (the
// invite SMS does; its code was sent with it).
const SmsCodeFlow = ({ purpose, copy, startWithPhone, phoneErrorFor, startAtCode = false }) => {
  const [phone, setPhone] = useState(phoneFromLink);
  // "phone" | "code" | "password"
  const [step, setStep] = useState(() => (startAtCode && phoneFromLink() ? "code" : "phone"));
  const [code, setCode] = useState("");
  const [password, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null); // { tone, title?, text }
  const [busy, setBusy] = useState(false);
  const [resendAt, setResendAt] = useState(null);
  const resendLeft = useCountdown(resendAt);

  const phoneRef = useRef(null);
  const codeRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);

  // Move focus to the first box of each new step.
  useEffect(() => {
    const target = { phone: phoneRef, code: codeRef, password: passwordRef }[step];
    target.current?.focus();
  }, [step]);

  const fail = (error, field) => {
    if (error instanceof OfflineError) setNotice({ tone: "error", text: NETWORK_MESSAGE });
    else if (field) setErrors({ [field]: FAILED_MESSAGE });
    else setNotice({ tone: "error", text: FAILED_MESSAGE });
  };

  const run = async (work) => {
    setBusy(true);
    setNotice(null);
    try {
      await work();
    } finally {
      setBusy(false);
    }
  };

  const submitPhone = (event) => {
    event.preventDefault();
    if (busy) return;
    const problem = phoneError(phone);
    setErrors({ phone: problem });
    if (problem) return phoneRef.current?.focus();
    run(async () => {
      try {
        const { resendAt: next } = await startWithPhone(phone);
        setResendAt(next);
        setCode("");
        setStep("code");
      } catch (error) {
        const message = phoneErrorFor?.(error) ?? limitProblem(error);
        if (message) {
          setErrors({ phone: message });
          phoneRef.current?.focus();
        } else fail(error);
      }
    });
  };

  const submitCode = (event) => {
    event.preventDefault();
    if (busy) return;
    const problem = codeError(code);
    setErrors({ code: problem });
    if (problem) return codeRef.current?.focus();
    run(async () => {
      try {
        await checkCode(phone, purpose, code);
        setStep("password");
      } catch (error) {
        const message = codeProblem(error);
        if (message) {
          setErrors({ code: message });
          codeRef.current?.select();
        } else fail(error);
      }
    });
  };

  const resend = () => {
    if (busy || resendLeft > 0) return;
    run(async () => {
      try {
        const { resendAt: next } = await sendCode(phone, purpose);
        setResendAt(next);
        setCode("");
        setErrors({});
        setNotice({ tone: "info", text: `We sent a new code to ${formatLocal(phone)}.` });
        codeRef.current?.focus();
      } catch (error) {
        const message = phoneErrorFor?.(error);
        if (isAuth(error, "too-soon")) setResendAt(error.retryAt);
        else if (limitProblem(error)) setErrors({ code: limitProblem(error) });
        else if (message) {
          // e.g. the number has no invite, or is already active.
          setStep("phone");
          setErrors({ phone: message });
        } else fail(error);
      }
    });
  };

  const submitPassword = (event) => {
    event.preventDefault();
    if (busy) return;
    const found = { password: newPasswordError(password), confirm: confirmError(password, confirm) };
    setErrors(found);
    if (found.password) return passwordRef.current?.focus();
    if (found.confirm) return confirmRef.current?.focus();
    run(async () => {
      try {
        const session = await setPassword(phone, purpose, code, password);
        signIn(session);
        navigate(homeFor(session.role), { replace: true });
      } catch (error) {
        // The code ran out (or was used up) while they chose a password.
        const message = codeProblem(error);
        if (message) {
          setStep("code");
          setErrors({ code: message });
        } else fail(error);
      }
    });
  };

  const changeNumber = () => {
    setStep("phone");
    setErrors({});
    setNotice(null);
    setResendAt(null);
  };

  const intro = {
    phone: copy.phoneIntro,
    code: copy.codeIntro(formatLocal(phone)),
    password: copy.passwordIntro,
  }[step];

  const sampleCode = step === "code" ? peekSampleCode(phone, purpose) : null;

  return (
    <AuthLayout title={copy.title} intro={intro}>
      {notice && <Notice tone={notice.tone} title={notice.title}>{notice.text}</Notice>}

      {step === "phone" && (
        <form noValidate onSubmit={submitPhone} className="flex flex-col gap-4">
          <PhoneField
            ref={phoneRef}
            value={phone}
            onChange={(value) => {
              setPhone(value);
              setErrors({});
            }}
            error={errors.phone}
          />
          <button type="submit" disabled={busy} className={`${buttonStyles.red} w-full`}>
            {busy ? "One moment…" : copy.phoneButton}
          </button>
        </form>
      )}

      {step === "code" && (
        <form noValidate onSubmit={submitCode} className="flex flex-col gap-4">
          <CodeField
            ref={codeRef}
            value={code}
            onChange={(value) => {
              setCode(value);
              setErrors({});
            }}
            error={errors.code}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" onClick={changeNumber} className={textButtonClass}>
              Change number
            </button>
            <button type="button" onClick={resend} disabled={busy || resendLeft > 0} className={textButtonClass}>
              {resendLeft > 0 ? `Resend code in ${clockText(resendLeft)}` : "Resend code"}
            </button>
          </div>
          <button type="submit" disabled={busy} className={`${buttonStyles.red} w-full`}>
            {busy ? "Checking…" : "Continue →"}
          </button>
          {sampleCode && (
            <DevNote>
              <p>
                No SMS is sent yet. The code for {formatLocal(phone)} is{" "}
                <button
                  type="button"
                  onClick={() => setCode(sampleCode)}
                  className="font-bold text-ink underline underline-offset-2"
                >
                  {sampleCode}
                </button>
                .
              </p>
            </DevNote>
          )}
        </form>
      )}

      {step === "password" && (
        <form noValidate onSubmit={submitPassword} className="flex flex-col gap-4">
          <PasswordField
            ref={passwordRef}
            label="New password"
            autoComplete="new-password"
            value={password}
            onChange={(value) => {
              setNewPassword(value);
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
            {busy ? "Saving…" : copy.passwordButton}
          </button>
        </form>
      )}

      <p className="text-center text-sm text-muted">
        {copy.footer}{" "}
        <Link to={phone ? `/login?phone=${phone}` : "/login"} className={textButtonClass}>
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
};

export default SmsCodeFlow;
