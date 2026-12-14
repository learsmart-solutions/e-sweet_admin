import React, { forwardRef, useId, useState } from "react";
import { CODE_LENGTH, formatNational, toCode, toNational } from "./authRules";

// Form pieces for the log in screens, matching Figma's "Input" (431:10574):
// a bold 13px label, a 1.5px ink box with 14px corners, and a red box and
// message when something is wrong. Each field takes `error` (a message or
// null) and links it to the input for screen readers.

const boxClass = (invalid) =>
  `flex w-full items-center overflow-hidden rounded-[14px] border-[1.5px] bg-cream-light focus-within:ring-2 focus-within:ring-tomato/40 ${
    invalid ? "border-tomato" : "border-ink"
  }`;

const inputClass =
  "min-w-0 flex-1 bg-transparent px-3.5 py-3 text-[15px] text-ink outline-none placeholder:text-muted/70";

export const FieldError = ({ id, children }) =>
  children ? (
    <p id={id} className="text-xs leading-4 text-tomato">
      {children}
    </p>
  ) : null;

const Field = ({ id, label, error, hint, action, children }) => (
  <div className="flex flex-col gap-1.5">
    <div className="flex items-baseline justify-between gap-3">
      <label htmlFor={id} className="text-[13px] font-bold">
        {label}
      </label>
      {action}
    </div>
    {children}
    {error ? (
      <FieldError id={`${id}-error`}>{error}</FieldError>
    ) : (
      hint && (
        <p id={`${id}-hint`} className="text-xs leading-4 text-muted">
          {hint}
        </p>
      )
    )}
  </div>
);

const describedBy = (id, error, hint) =>
  error ? `${id}-error` : hint ? `${id}-hint` : undefined;

// A plain text field (a name, say), in the same box as the others.
export const TextField = forwardRef(function TextField(
  { label, value, onChange, error, hint, ...props },
  ref,
) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <div className={boxClass(Boolean(error))}>
        <input
          ref={ref}
          id={id}
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy(id, error, hint)}
          className={inputClass}
          {...props}
        />
      </div>
    </Field>
  );
});

// Staff log in with their email address (the one they were invited with).
export const EmailField = forwardRef(function EmailField(
  { label = "Email address", value, onChange, error, hint, ...props },
  ref,
) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <div className={boxClass(Boolean(error))}>
        <input
          ref={ref}
          id={id}
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="off"
          spellCheck="false"
          placeholder="name@example.com"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy(id, error, hint)}
          className={inputClass}
          {...props}
        />
      </div>
    </Field>
  );
});

// value: national digits ("8035550101"); onChange gets the same.
export const PhoneField = forwardRef(function PhoneField(
  { label = "Phone number", value, onChange, error, hint, ...props },
  ref,
) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <div className={boxClass(Boolean(error))}>
        <span className="flex shrink-0 items-center gap-1.5 self-stretch border-r border-sand pr-3 pl-3.5 text-[15px] font-semibold">
          <span aria-hidden="true">🇳🇬</span>
          <span>
            <span className="sr-only">Nigeria, </span>+234
          </span>
        </span>
        <input
          ref={ref}
          id={id}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="803 555 0101"
          value={formatNational(value)}
          onChange={(event) => onChange(toNational(event.target.value))}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy(id, error, hint)}
          className={inputClass}
          {...props}
        />
      </div>
    </Field>
  );
});

export const PasswordField = forwardRef(function PasswordField(
  { label = "Password", value, onChange, error, hint, action, autoComplete = "current-password", ...props },
  ref,
) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <Field id={id} label={label} error={error} hint={hint} action={action}>
      <div className={boxClass(Boolean(error))}>
        <input
          ref={ref}
          id={id}
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          autoCapitalize="off"
          spellCheck="false"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy(id, error, hint)}
          className={inputClass}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShown((now) => !now)}
          aria-pressed={shown}
          aria-label={shown ? "Hide password" : "Show password"}
          className="mr-1.5 shrink-0 rounded-full px-3 py-1.5 text-[13px] font-bold text-muted outline-none hover:bg-sand focus-visible:ring-2 focus-visible:ring-tomato"
        >
          {shown ? "Hide" : "Show"}
        </button>
      </div>
    </Field>
  );
});

// One box for the 6 digits, so pasting and the phone's SMS autofill
// (autocomplete="one-time-code") both work.
export const CodeField = forwardRef(function CodeField(
  { label = "6-digit code", value, onChange, error, hint, ...props },
  ref,
) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <div className={boxClass(Boolean(error))}>
        <input
          ref={ref}
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={CODE_LENGTH + 2}
          placeholder="••••••"
          value={value}
          onChange={(event) => onChange(toCode(event.target.value))}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy(id, error, hint)}
          className={`${inputClass} text-center font-display text-2xl font-bold tracking-[0.5em]`}
          {...props}
        />
      </div>
    </Field>
  );
});

const InfoIcon = () => (
  <svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true" className="mt-0.5 shrink-0">
    <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.6" />
    <path d="M10 9v5M10 6.2v.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

// Figma's "Your account isn't active yet" box. tone: "warning" (sun),
// "error" (tomato) or "info" (sand). Announced when it appears.
const NOTICE_TONES = {
  warning: "bg-sun/30 text-ink",
  error: "bg-tomato/10 text-ink",
  info: "bg-sand text-ink",
};

export const Notice = ({ tone = "warning", title, children }) => (
  <div role={tone === "error" ? "alert" : "status"} className={`flex gap-3 rounded-2xl px-4 py-3.5 ${NOTICE_TONES[tone]}`}>
    <InfoIcon />
    <div className="flex flex-col gap-0.5 text-sm leading-5">
      {title && <p className="text-[15px] font-bold">{title}</p>}
      {children && <div>{children}</div>}
    </div>
  </div>
);

// A red text button, like "Forgot password?".
export const textButtonClass =
  "rounded text-[13px] font-bold text-tomato outline-none hover:underline focus-visible:ring-2 focus-visible:ring-tomato disabled:cursor-not-allowed disabled:text-muted disabled:no-underline";

// Development only: shows sample values (accounts, SMS codes) so the
// screens can be tried without the API. Never rendered in production.
export const DevNote = ({ children }) =>
  import.meta.env.DEV ? (
    <div className="rounded-2xl border-[1.5px] border-dashed border-sand px-4 py-3 text-xs leading-5 text-muted">
      <p className="font-bold text-ink">Sample data (development only)</p>
      {children}
    </div>
  ) : null;
