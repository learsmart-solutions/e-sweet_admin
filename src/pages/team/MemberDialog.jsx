import React, { useId, useRef, useState } from "react";
import useModal from "../../hooks/useModal";
import { buttonStyles } from "../../components/buttonStyles";
import closeIcon from "../../assets/icons/close.svg";
import { emailError } from "../../lib/auth";
import { ROLE_INFO, ROLE_ORDER, roleChangeNote } from "./teamRules";

// Figma "Team & roles · Invite team member" (453:13898) and "· Edit member"
// (453:14032). One box for both: `member` is null when inviting.
//
//   lockRole   can't change this person's role (yourself, or the last admin)
//   canRemove  shows "Remove from team"

const Tick = () => (
  <svg viewBox="0 0 12 12" width="11" height="11" fill="none" aria-hidden="true">
    <path d="m2.5 6.2 2.3 2.3 4.7-5" stroke="#FFFBF3" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const fieldClass = (invalid) =>
  `h-12 w-full rounded-xl border-[1.5px] bg-cream-light px-3.5 text-[15px] outline-none focus:ring-2 focus:ring-tomato/30 ${
    invalid ? "border-tomato" : "border-ink"
  }`;

const MemberDialog = ({ member, lockRole, lockReason, canRemove, busy, error, onSave, onRemove, onClose }) => {
  const editing = Boolean(member);
  const titleId = useId();
  const nameId = useId();
  const emailId = useId();
  const nameRef = useRef(null);
  const boxRef = useModal(true, busy ? () => {} : onClose, nameRef);

  const [name, setName] = useState(member?.name ?? "");
  const [email, setEmail] = useState(member?.email ?? "");
  const [role, setRole] = useState(member?.role ?? "attendant");
  const [tried, setTried] = useState(false);

  const nameError = !name.trim() ? "Enter their full name" : null;
  // Staff log in with this email. Sample members may not have one yet.
  const emailProblem = !editing || email.trim() ? emailError(email) : null;
  const showErrors = tried;
  const note = editing ? roleChangeNote(name || member.name, member.role, role) : null;

  const submit = (event) => {
    event.preventDefault();
    setTried(true);
    if (nameError || emailProblem) {
      (nameError ? nameRef.current : boxRef.current?.querySelector(`#${CSS.escape(emailId)}`))?.focus();
      return;
    }
    onSave({ name: name.trim(), email: email.trim(), role });
  };

  const first = (member?.name ?? "").split(/\s+/)[0];

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center p-4">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={busy ? undefined : onClose}
        className="absolute inset-0 cursor-default bg-ink/50"
      />
      <form
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        noValidate
        onSubmit={submit}
        className="relative flex max-h-[calc(100vh-32px)] w-full max-w-[520px] flex-col gap-4 overflow-y-auto rounded-[24px] bg-cream-light p-6 shadow-[0_24px_48px_rgba(21,19,18,0.25)] supports-[height:100svh]:max-h-[calc(100svh-32px)]"
      >
        <div className="flex items-center gap-3">
          <h2 id={titleId} className="flex-1 font-display text-2xl font-extrabold">
            {editing ? `Edit ${member.name}` : "Invite team member"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="grid size-10 shrink-0 place-items-center rounded-full border-[1.5px] border-ink outline-none hover:bg-sand focus-visible:ring-2 focus-visible:ring-tomato"
          >
            <img src={closeIcon} alt="" width="18" height="18" />
          </button>
        </div>

        {!editing && (
          <p className="text-sm leading-5 text-muted">
            You’ll get a link to send them (WhatsApp works). It lets them set their password and expires in 48 hours.
          </p>
        )}

        <label htmlFor={nameId} className="flex flex-col gap-1.5">
          <span className="text-sm font-bold">Full name</span>
          <input
            ref={nameRef}
            id={nameId}
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="off"
            aria-invalid={showErrors && Boolean(nameError)}
            aria-describedby={showErrors && nameError ? `${nameId}-error` : undefined}
            className={fieldClass(showErrors && nameError)}
          />
          {showErrors && nameError && (
            <span id={`${nameId}-error`} className="text-xs font-semibold text-tomato">
              {nameError}
            </span>
          )}
        </label>

        <label htmlFor={emailId} className="flex flex-col gap-1.5">
          <span className="text-sm font-bold">Email address</span>
          <input
            id={emailId}
            type="email"
            inputMode="email"
            autoCapitalize="off"
            spellCheck="false"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="off"
            aria-invalid={showErrors && Boolean(emailProblem)}
            aria-describedby={`${emailId}-hint`}
            className={fieldClass(showErrors && emailProblem)}
          />
          <span id={`${emailId}-hint`} className={`text-xs ${showErrors && emailProblem ? "font-semibold text-tomato" : "text-muted"}`}>
            {showErrors && emailProblem ? emailProblem : "Used to log in"}
          </span>
        </label>

        <fieldset disabled={lockRole} className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-bold">Role</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {/* The API invites chefs, attendants and drivers, not admins. */}
            {ROLE_ORDER.filter((id) => editing || id !== "admin").map((id) => {
              const info = ROLE_INFO[id];
              const selected = role === id;
              return (
                <label
                  key={id}
                  className={`relative flex min-h-[68px] cursor-pointer flex-col justify-center gap-0.5 rounded-2xl border-[1.5px] px-3 py-2.5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-tomato has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60 ${
                    selected ? "border-tomato bg-tomato/10" : "border-sand bg-cream hover:border-ink/40"
                  }`}
                >
                  <input
                    type="radio"
                    name="role"
                    value={id}
                    checked={selected}
                    onChange={() => setRole(id)}
                    className="sr-only"
                  />
                  <span className="flex items-center gap-1.5 text-[15px] font-bold">
                    <img src={info.icon} alt="" width="15" height="15" className="size-[15px] brightness-0" />
                    {info.label}
                  </span>
                  <span className="text-xs text-muted">{info.short}</span>
                  {selected && (
                    <span className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-tomato">
                      <Tick />
                    </span>
                  )}
                </label>
              );
            })}
          </div>
          {lockRole && lockReason && <p className="text-xs text-muted">{lockReason}</p>}
        </fieldset>

        {note && <p className="rounded-xl bg-sun/30 px-3.5 py-2.5 text-sm">{note}</p>}

        {error && (
          <p role="alert" className="rounded-xl bg-tomato/10 px-3.5 py-2.5 text-sm font-semibold text-tomato">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          {editing && canRemove && (
            <button
              type="button"
              onClick={onRemove}
              disabled={busy}
              className="mr-auto rounded-full px-2 py-2 text-sm font-bold text-tomato outline-none hover:bg-tomato/10 focus-visible:ring-2 focus-visible:ring-tomato"
            >
              Remove {first ? `${first} ` : ""}from team
            </button>
          )}
          <div className="ml-auto flex gap-3">
            <button type="button" onClick={onClose} disabled={busy} className={`${buttonStyles.ghost} py-3.5`}>
              Cancel
            </button>
            <button type="submit" disabled={busy} aria-busy={busy} className={`${buttonStyles.red} py-3.5`}>
              {busy ? "Saving…" : editing ? "Save" : "Send invite →"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default MemberDialog;
