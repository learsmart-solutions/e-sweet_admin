import React, { useCallback, useRef, useState } from "react";
import PageHeader from "../../components/PageHeader";
import EmptyState from "../../components/EmptyState";
import { buttonStyles } from "../../components/buttonStyles";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import Toast from "../../components/ui/Toast";
import useRequest from "../../hooks/useRequest";
import {
  PhoneInUseError,
  TeamRuleError,
  ValidationError,
  fetchPeople,
  inviteTeamMember,
  removeTeamMember,
  resendInvite,
  updateTeamMember,
} from "../../lib/api";
import { ApiError, OfflineError } from "../../lib/request";
import { inviteLink } from "../../lib/auth";
import wifiOffIcon from "../../assets/icons/wifi-off.svg";
import MemberDialog from "./MemberDialog";
import { PERMISSIONS, ROLE_INFO, ROLE_ORDER, roleLabel } from "./teamRules";

// Team & roles (Figma Part 2: 452:13887 and its invite, edit, remove and
// invite-sent states). Admins only (see sections.js).

const Check = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
    <path d="m3 8.5 3.2 3.2L13 4.5" stroke="#2F7D4A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const PermissionCell = ({ value }) => {
  if (value === true) {
    return (
      <>
        <Check />
        <span className="sr-only">Yes</span>
      </>
    );
  }
  if (value === false) {
    return (
      <>
        <span aria-hidden="true" className="text-muted">—</span>
        <span className="sr-only">No</span>
      </>
    );
  }
  return <span className="text-[11px] leading-4 font-semibold text-ink">{value}</span>;
};

const errorMessage = (error) => {
  if (error instanceof OfflineError) return "No internet. Nothing was changed; try again when you're back online.";
  if (error instanceof TeamRuleError || error instanceof ValidationError) return error.message;
  if (error instanceof ApiError && error.status < 500) return error.message;
  if (error instanceof PhoneInUseError) {
    // Names can end in a full stop ("Sade K."); don't add a second one.
    const sentence = error.message.endsWith(".") ? error.message : `${error.message}.`;
    return `${sentence} Each person logs in with their own number.`;
  }
  return "Something went wrong. Nothing was changed; try again.";
};

const TeamRoles = ({ session }) => {
  const people = useRequest(fetchPeople);
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState(null); // { member: person | null }
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState(null);
  // The link of the invite just made, to pass on: { name, link }.
  const [invite, setInvite] = useState(null);
  const [toast, setToast] = useState(null);
  const toastCount = useRef(0);

  const say = (message, tone = "success") => {
    toastCount.current += 1;
    setToast({ id: toastCount.current, message, tone });
  };
  const clearToast = useCallback(() => setToast(null), []);

  const list = people.data ?? [];
  const admins = list.filter((p) => p.role === "admin" && p.status === "Active");
  const invited = list.filter((p) => p.status === "Invited").length;
  // Staff log in (auth.js) puts the account id in the session.
  const isYou = (person) => person.id === session.id;

  // You can't take away your own admin rights, and there must always be one
  // active admin left to run the team.
  const lockFor = (person) => {
    if (!person) return null;
    if (isYou(person)) return "You can't change your own role. Ask another admin.";
    if (person.role === "admin" && admins.length <= 1 && person.status === "Active") {
      return "This is the only admin. Make someone else admin first.";
    }
    return null;
  };

  const q = query.trim().toLowerCase();
  const qDigits = q.replace(/\D/g, "");
  const shown = list
    .filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.email ?? "").toLowerCase().includes(q) ||
        (qDigits && (p.phone ?? "").replace(/\D/g, "").includes(qDigits)),
    )
    .sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || a.name.localeCompare(b.name));

  const run = async (work) => {
    setBusy(true);
    setDialogError(null);
    try {
      return await work();
    } catch (error) {
      setDialogError(errorMessage(error));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const save = async (values) => {
    const member = dialog.member;
    const result = await run(() =>
      member ? updateTeamMember(member.id, values, { byId: session.id }) : inviteTeamMember(values),
    );
    if (!result) return;
    setDialog(null);
    if (member) say(`${result.name} saved`);
    else setInvite({ name: result.person.name, link: inviteLink(result.token) });
  };

  // A new link for the same email; the old one stops working.
  const resend = async (person) => {
    try {
      const result = await resendInvite(person.id);
      setInvite({ name: result.person.name, link: inviteLink(result.token) });
    } catch (error) {
      say(errorMessage(error), "error");
    }
  };

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(invite.link);
      say("Invite link copied");
    } catch {
      say("Couldn't copy. Select the link and copy it yourself.", "error");
    }
  };

  const confirmRemove = async () => {
    const person = removing;
    setBusy(true);
    try {
      await removeTeamMember(person.id, { byId: session.id });
      setRemoving(null);
      setDialog(null);
      say(`${person.name} removed from the team`, "info");
    } catch (error) {
      say(errorMessage(error), "error");
    } finally {
      setBusy(false);
    }
  };

  if (!people.data && (people.status === "offline" || people.status === "error")) {
    return (
      <div className="flex flex-col gap-8">
        <PageHeader title="Team & roles" />
        <div className="grid place-items-center pt-16">
          <EmptyState
            icon={wifiOffIcon}
            title={people.status === "offline" ? "No internet connection" : "Couldn't load the team"}
            action={
              <button type="button" onClick={people.reload} className={buttonStyles.ink}>
                Try again
              </button>
            }
          >
            Check the Wi‑Fi and try again.
          </EmptyState>
        </div>
      </div>
    );
  }

  const loading = !people.data;
  const lock = lockFor(dialog?.member);

  return (
    <div className="flex flex-col gap-5 pb-10">
      <PageHeader
        title="Team & roles"
        subtitle={
          loading
            ? "Loading the team…"
            : `${list.length} people${invited ? ` · ${invited} invite${invited === 1 ? "" : "s"} waiting` : ""}`
        }
        search={{ value: query, onChange: setQuery, placeholder: "Search name or email", label: "Search the team" }}
        actions={
          <button type="button" onClick={() => { setDialogError(null); setDialog({ member: null }); }} className={buttonStyles.red}>
            + Invite team member
          </button>
        }
      />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,330px)_minmax(0,1fr)]">
        <ul aria-label="Roles" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          {ROLE_ORDER.map((id) => {
            const info = ROLE_INFO[id];
            const count = list.filter((p) => p.role === id).length;
            return (
              <li key={id} className="flex gap-3 rounded-[20px] bg-cream-light p-4">
                <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${info.tone}`}>
                  <img src={info.icon} alt="" width="20" height="20" className="size-5 brightness-0 invert" />
                </span>
                <div className="min-w-0">
                  <p className="flex items-baseline gap-2">
                    <span className="font-display text-lg font-extrabold">{info.label}</span>
                    {!loading && (
                      <span className="text-xs text-muted">
                        {count} {count === 1 ? "person" : "people"}
                      </span>
                    )}
                  </p>
                  <p className="text-[13px] leading-5 text-muted">{info.description}</p>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="overflow-x-auto rounded-[20px] bg-cream-light">
          <table className="w-full min-w-[500px] text-left text-sm">
            <caption className="sr-only">What each role can do</caption>
            <thead>
              <tr className="text-[11px] font-bold tracking-[0.06em] text-muted uppercase">
                <th scope="col" className="px-4 py-3">What each role can do</th>
                {ROLE_ORDER.map((id) => (
                  <th key={id} scope="col" className="w-[78px] px-1.5 py-3 text-center xl:w-[92px] xl:px-2">
                    {ROLE_INFO[id].label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSIONS.map((row) => (
                <tr key={row.label} className="border-t border-sand">
                  <th scope="row" className="px-4 py-2.5 font-semibold">{row.label}</th>
                  {ROLE_ORDER.map((id) => (
                    <td key={id} className="px-2 py-2.5 text-center align-middle">
                      <span className="inline-flex justify-center"><PermissionCell value={row[id]} /></span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-separate border-spacing-y-1.5 text-left text-sm">
          <caption className="sr-only">Team members</caption>
          <thead>
            <tr className="text-[11px] font-bold tracking-[0.06em] text-muted uppercase">
              <th scope="col" className="px-4 py-2">Name</th>
              <th scope="col" className="px-4 py-2">Role</th>
              <th scope="col" className="px-4 py-2">Email</th>
              <th scope="col" className="px-4 py-2">Status</th>
              <th scope="col" className="px-4 py-2"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {loading &&
              [0, 1, 2, 3].map((i) => (
                <tr key={i} aria-hidden="true">
                  <td colSpan={5} className="h-14 rounded-xl bg-cream-light/70" />
                </tr>
              ))}
            {!loading && shown.length === 0 && (
              <tr>
                <td colSpan={5} className="rounded-xl bg-cream-light px-4 py-8 text-center text-muted">
                  No one matches “{query}”.
                </td>
              </tr>
            )}
            {shown.map((person) => (
              <tr key={person.id} className="bg-cream-light">
                <th scope="row" className="rounded-l-xl px-4 py-4 font-semibold">
                  {person.name}
                  {isYou(person) && <span className="font-normal text-muted"> (you)</span>}
                </th>
                <td className="px-4 py-4">{roleLabel(person.role)}</td>
                <td className="px-4 py-4 break-all">{person.email || <span className="text-muted">No email yet</span>}</td>
                <td className={`px-4 py-4 font-bold ${person.status === "Active" ? "text-leaf" : "text-tomato"}`}>
                  {person.status}
                </td>
                <td className="rounded-r-xl px-4 py-2 text-right whitespace-nowrap">
                  {person.status === "Invited" && (
                    <>
                      <button
                        type="button"
                        onClick={() => resend(person)}
                        className="min-h-10 rounded-full px-2 font-bold text-tomato outline-none hover:underline focus-visible:ring-2 focus-visible:ring-tomato"
                      >
                        Resend<span className="sr-only"> invite to {person.name}</span>
                      </button>
                      <span aria-hidden="true" className="text-tomato">·</span>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => { setDialogError(null); setDialog({ member: person }); }}
                    className="min-h-10 rounded-full px-2 font-bold text-tomato outline-none hover:underline focus-visible:ring-2 focus-visible:ring-tomato"
                  >
                    Edit<span className="sr-only"> {person.name}</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {dialog && !removing && (
        <MemberDialog
          key={dialog.member?.id ?? "new"}
          member={dialog.member}
          lockRole={Boolean(lock)}
          lockReason={lock}
          canRemove={Boolean(dialog.member) && !lock}
          busy={busy}
          error={dialogError}
          onSave={save}
          onRemove={() => setRemoving(dialog.member)}
          onClose={() => setDialog(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(removing)}
        title={`Remove ${removing?.name} from the team?`}
        confirmLabel="Remove"
        cancelLabel="Keep"
        busy={busy}
        onConfirm={confirmRemove}
        onCancel={() => setRemoving(null)}
      >
        They'll be signed out straight away and can't log in again. Their past order actions stay
        in the history.
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(invite)}
        title={`Send ${invite?.name ?? "them"} this link`}
        confirmLabel="Copy link"
        cancelLabel="Done"
        note="Works once, for 48 hours. Inviting the same email again replaces it."
        onConfirm={copyInvite}
        onCancel={() => setInvite(null)}
        extra={
          <p className="rounded-xl bg-cream px-3.5 py-3 font-mono text-[13px] break-all select-all">{invite?.link}</p>
        }
      >
        They open it, add their name and choose a password, then log in with their email. We don’t send it for you
        yet, so share it on WhatsApp or by email.
      </ConfirmDialog>

      <Toast toast={toast} onDone={clearToast} />
    </div>
  );
};

export default TeamRoles;
