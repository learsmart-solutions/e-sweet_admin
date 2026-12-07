import React, { useId, useMemo, useRef, useState } from "react";
import useModal from "../../hooks/useModal";
import Switch from "../../components/ui/Switch";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { buttonStyles } from "../../components/buttonStyles";
import { AutomationError, saveAutomation } from "../../lib/customersApi";
import { OfflineError } from "../../lib/request";
import { formatClock } from "../../lib/format";
import closeIcon from "../../assets/icons/close.svg";
import {
  MAX_MESSAGE,
  TOKENS,
  audienceText,
  daysSince,
  fillMessage,
  lapsedCount,
  smsInfo,
  validateAutomation,
} from "./customerRules";

// Figma "Automation modal" (459:15229): when it sends, WhatsApp or SMS,
// the message with placeholders, and a live preview as one customer
// would get it. Closing with unsaved changes asks first.

const CHANNELS = [
  { id: "whatsapp", label: "WhatsApp" },
  { id: "sms", label: "SMS" },
];

const formOf = ({ on, timing, channel, message }) => ({ on, timing, channel, message });

const sameForm = (a, b) =>
  a.on === b.on && a.timing === b.timing && a.channel === b.channel && a.message === b.message;

// Who the preview is written to: someone the message would really reach.
const previewCustomer = (customers, automation, timing) => {
  if (automation.audience === "lapsed") {
    const days = Number.parseInt(timing, 10) || 14;
    const lapsed = customers.find((customer) => daysSince(customer.lastOrder) >= days);
    if (lapsed) return lapsed;
  }
  return customers.find((customer) => customer.favourite) ?? customers[0] ?? null;
};

const Label = ({ htmlFor, id, children }) =>
  htmlFor ? (
    <label htmlFor={htmlFor} className="text-sm font-bold">
      {children}
    </label>
  ) : (
    <p id={id} className="text-sm font-bold">
      {children}
    </p>
  );

const AutomationDialog = ({ automation, customers, onClose, onSaved }) => {
  const titleId = useId();
  const timingId = useId();
  const channelId = useId();
  const messageId = useId();
  const errorId = useId();
  const messageRef = useRef(null);

  const original = useMemo(() => formOf(automation), [automation]);
  const [form, setForm] = useState(original);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [confirmingClose, setConfirmingClose] = useState(false);
  // The preview bubble's time: when the dialog opened.
  const [sentAt] = useState(() => formatClock(new Date().toISOString()));
  const dirty = !sameForm(form, original);

  const requestClose = () => {
    if (saving) return;
    if (dirty) setConfirmingClose(true);
    else onClose();
  };
  const boxRef = useModal(true, requestClose);

  const update = (changes) => {
    setForm((current) => ({ ...current, ...changes }));
    setErrors((current) => {
      const next = { ...current, form: undefined };
      Object.keys(changes).forEach((key) => delete next[key]);
      return next;
    });
  };

  // Puts a placeholder where the cursor is, then puts the cursor after it.
  const insertToken = (token) => {
    const field = messageRef.current;
    const start = field?.selectionStart ?? form.message.length;
    const end = field?.selectionEnd ?? form.message.length;
    const message = form.message.slice(0, start) + token + form.message.slice(end);
    update({ message });
    requestAnimationFrame(() => {
      field?.focus();
      field?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const save = async (event) => {
    event.preventDefault();
    const problems = validateAutomation(form);
    if (Object.keys(problems).length) {
      setErrors(problems);
      messageRef.current?.focus();
      return;
    }
    setSaving(true);
    try {
      const saved = await saveAutomation(automation.id, form);
      onSaved(saved);
    } catch (error) {
      setSaving(false);
      if (error instanceof AutomationError && error.field !== "id") {
        setErrors({ [error.field]: error.message });
      } else {
        setErrors({
          form:
            error instanceof OfflineError
              ? "Couldn't save. Check your connection and try again."
              : error.message || "Couldn't save. Try again.",
        });
      }
    }
  };

  const customer = previewCustomer(customers, automation, form.timing);
  const preview = fillMessage(form.message, customer) || "Your message shows here.";
  const count = automation.audience === "lapsed" ? lapsedCount(customers, form.timing) : 0;
  const sms = smsInfo(fillMessage(form.message, customer));
  const timingNote = automation.note;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center px-4 py-6">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={requestClose}
        className="absolute inset-0 cursor-default bg-ink/50"
      />
      <form
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onSubmit={save}
        noValidate
        className="relative flex max-h-full w-full max-w-[720px] flex-col gap-5 overflow-y-auto rounded-[24px] bg-cream-light p-7 outline-none"
      >
        <header className="flex items-center gap-3">
          <h2 id={titleId} className="min-w-0 flex-1 font-display text-[26px] leading-tight font-extrabold">
            Edit “{automation.name}”
          </h2>
          <span className="text-sm font-bold" aria-hidden="true">
            {form.on ? "On" : "Off"}
          </span>
          <Switch
            checked={form.on}
            onChange={(on) => update({ on })}
            label={`Send “${automation.name}” messages`}
          />
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close"
            className="grid size-9 shrink-0 place-items-center rounded-full border-[1.5px] border-ink outline-none hover:bg-sand focus-visible:ring-2 focus-visible:ring-tomato"
          >
            <img src={closeIcon} alt="" width="18" height="18" />
          </button>
        </header>

        <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_260px]">
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={timingId}>When it sends</Label>
              <select
                id={timingId}
                value={form.timing}
                onChange={(event) => update({ timing: event.target.value })}
                disabled={automation.timings.length < 2}
                aria-invalid={Boolean(errors.timing)}
                className="h-[46px] w-full rounded-xl border-[1.5px] border-ink bg-cream-light px-3.5 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-tomato disabled:border-ink/20 disabled:text-muted"
              >
                {automation.timings.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
              {errors.timing && <p className="text-xs font-semibold text-tomato">{errors.timing}</p>}
              {timingNote && <p className="text-xs text-muted">{timingNote}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label id={channelId}>Channel</Label>
              <div role="radiogroup" aria-labelledby={channelId} className="flex gap-2">
                {CHANNELS.map((channel) => {
                  const selected = form.channel === channel.id;
                  return (
                    <button
                      key={channel.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => update({ channel: channel.id })}
                      className={`inline-flex h-9 items-center rounded-full px-3.5 text-sm font-bold outline-none focus-visible:ring-2 focus-visible:ring-tomato focus-visible:ring-offset-2 ${
                        selected ? "bg-ink text-cream-light" : "border border-ink/15 bg-cream-light hover:bg-white"
                      }`}
                    >
                      {channel.label}
                    </button>
                  );
                })}
              </div>
              {errors.channel && <p className="text-xs font-semibold text-tomato">{errors.channel}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={messageId}>Message</Label>
              <textarea
                id={messageId}
                ref={messageRef}
                rows={4}
                value={form.message}
                onChange={(event) => update({ message: event.target.value })}
                aria-invalid={Boolean(errors.message)}
                aria-describedby={errors.message ? errorId : undefined}
                className={`w-full resize-y rounded-xl border-[1.5px] bg-cream-light px-3.5 py-3 text-[15px] leading-6 outline-none focus-visible:ring-2 focus-visible:ring-tomato ${
                  errors.message ? "border-tomato" : "border-ink"
                }`}
              />
              {errors.message && (
                <p id={errorId} className="text-xs font-semibold text-tomato">
                  {errors.message}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {TOKENS.map((token) => (
                  <button
                    key={token}
                    type="button"
                    onClick={() => insertToken(token)}
                    aria-label={`Add ${token}`}
                    className="rounded-full bg-sand/70 px-2.5 py-1 text-xs font-bold outline-none hover:bg-sand focus-visible:ring-2 focus-visible:ring-tomato"
                  >
                    {token}
                  </button>
                ))}
                <span className="ml-auto text-xs text-muted">
                  {form.channel === "sms"
                    ? `${sms.length} characters · ${sms.parts} ${sms.parts === 1 ? "text" : "texts"} per customer`
                    : `${form.message.trim().length}/${MAX_MESSAGE}`}
                </span>
              </div>
            </div>
          </div>

          <aside aria-label="Preview" className="flex flex-col gap-3 self-start rounded-[20px] bg-sand/80 p-4">
            <p className="text-[11px] font-bold tracking-[0.06em] text-muted uppercase">Preview</p>
            <div className="flex flex-col gap-1.5 rounded-2xl bg-cream-light p-3.5">
              <p className="text-xs font-bold text-leaf">e&apos;sweet</p>
              <p className="text-sm leading-[21px] break-words whitespace-pre-wrap">{preview}</p>
              <p className="text-[11px] text-muted">{sentAt}</p>
            </div>
            <p className="text-xs text-muted">{audienceText(automation.audience, count)}</p>
            {!form.on && (
              <p className="text-xs font-semibold text-muted">Off: nothing sends until you turn it on.</p>
            )}
          </aside>
        </div>

        {errors.form && (
          <p role="alert" className="text-sm font-semibold text-tomato">
            {errors.form}
          </p>
        )}

        <footer className="flex flex-wrap justify-end gap-2.5">
          <button type="button" onClick={requestClose} disabled={saving} className={`${buttonStyles.ghost} py-3`}>
            Cancel
          </button>
          <button type="submit" disabled={saving} aria-busy={saving} className={`${buttonStyles.red} py-3`}>
            {saving ? "Saving…" : "Save automation"}
          </button>
        </footer>
      </form>

      <ConfirmDialog
        open={confirmingClose}
        title="Discard your changes?"
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onConfirm={onClose}
        onCancel={() => setConfirmingClose(false)}
      >
        Your edits to “{automation.name}” haven’t been saved.
      </ConfirmDialog>
    </div>
  );
};

export default AutomationDialog;
