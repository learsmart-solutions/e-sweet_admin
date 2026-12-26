import React, { useCallback, useRef, useState } from "react";
import PageHeader from "../../components/PageHeader";
import EmptyState from "../../components/EmptyState";
import { buttonStyles } from "../../components/buttonStyles";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import Toast from "../../components/ui/Toast";
import useRequest from "../../hooks/useRequest";
import { ValidationError, fetchTeam, inviteTeamMember, setTeamMemberActive } from "../../lib/api";
import { ApiError, OfflineError } from "../../lib/request";
import { inviteLink } from "../../lib/auth";
import wifiOffIcon from "../../assets/icons/wifi-off.svg";
import InviteDialog from "./InviteDialog";
import { PERMISSIONS, ROLE_INFO, ROLE_ORDER, roleLabel } from "./teamRules";

// Team & roles (Figma Part 2: 452:13887 and its invite, remove and
// invite-sent states). Admins only (see sections.js). The API keeps everyone
// who ever had an account, so people are deactivated, not removed, and it
// can't change roles yet, so there is no Edit.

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

const STATUS_ORDER = ["Active", "Invited", "Deactivated"];
const STATUS_TONE = { Active: "text-leaf", Invited: "text-tomato", Deactivated: "text-muted" };

const rowButton =
  "min-h-10 rounded-full px-2 font-bold text-tomato outline-none hover:underline focus-visible:ring-2 focus-visible:ring-tomato disabled:opacity-60";

const errorMessage = (error) => {
  if (error instanceof OfflineError) return "Couldn't reach the server. Check your internet and the list, then try again.";
  if (error instanceof ValidationError) return error.message;
  if (error instanceof ApiError && error.status < 500) return error.message;
  return "Something went wrong. Check the list, then try again.";
};

const TeamRoles = ({ session }) => {
  const people = useRequest(fetchTeam);
  const [query, setQuery] = useState("");
  const [inviting, setInviting] = useState(false);
  // Waiting for a yes: { person, active } with what the account becomes.
  const [switching, setSwitching] = useState(null);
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
  const activeCount = list.filter((p) => p.status === "Active").length;
  const invited = list.filter((p) => p.status === "Invited").length;
  // Staff log in (auth.js) puts the account id in the session.
  const isYou = (person) => person.id === session.id;

  const q = query.trim().toLowerCase();
  const shown = list
    .filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q),
    )
    .sort(
      (a, b) =>
        STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) ||
        ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) ||
        a.name.localeCompare(b.name),
    );

  const sendInvite = async (values) => {
    setBusy(true);
    setDialogError(null);
    try {
      const { person, token } = await inviteTeamMember(values);
      setInviting(false);
      setInvite({ name: person.name, link: inviteLink(token) });
    } catch (error) {
      setDialogError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  // A new link for the same email; the old one stops working.
  const resend = async (person) => {
    setBusy(true);
    try {
      const { token } = await inviteTeamMember(person);
      setInvite({ name: person.name, link: inviteLink(token) });
    } catch (error) {
      say(errorMessage(error), "error");
    } finally {
      setBusy(false);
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

  const confirmSwitch = async () => {
    const { person, active } = switching;
    setBusy(true);
    try {
      await setTeamMemberActive(person.id, active);
      say(active ? `${person.name} can log in again` : `${person.name} can't log in any more`, active ? "success" : "info");
    } catch (error) {
      say(errorMessage(error), "error");
    } finally {
      setSwitching(null);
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

  return (
    <div className="flex flex-col gap-5 pb-10">
      <PageHeader
        title="Team & roles"
        subtitle={
          loading
            ? "Loading the team…"
            : `${activeCount} active${invited ? ` · ${invited} invite${invited === 1 ? "" : "s"} waiting` : ""}`
        }
        search={{ value: query, onChange: setQuery, placeholder: "Search name or email", label: "Search the team" }}
        actions={
          <button type="button" onClick={() => { setDialogError(null); setInviting(true); }} className={buttonStyles.red}>
            + Invite team member
          </button>
        }
      />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,330px)_minmax(0,1fr)]">
        <ul aria-label="Roles" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          {ROLE_ORDER.map((id) => {
            const info = ROLE_INFO[id];
            const count = list.filter((p) => p.role === id && p.status === "Active").length;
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

        <div className="relative overflow-x-auto rounded-[20px] bg-cream-light">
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

      <div className="relative overflow-x-auto">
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
                  {q ? `No one matches “${query}”.` : "No staff accounts yet."}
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
                <td className="px-4 py-4 break-all">{person.email}</td>
                <td className={`px-4 py-4 font-bold ${STATUS_TONE[person.status]}`}>
                  {person.status}
                </td>
                <td className="rounded-r-xl px-4 py-2 text-right whitespace-nowrap">
                  {person.status === "Invited" && (
                    <button type="button" disabled={busy} onClick={() => resend(person)} className={rowButton}>
                      New link<span className="sr-only"> for {person.name}</span>
                    </button>
                  )}
                  {person.status === "Active" && !isYou(person) && (
                    <button type="button" disabled={busy} onClick={() => setSwitching({ person, active: false })} className={rowButton}>
                      Deactivate<span className="sr-only"> {person.name}</span>
                    </button>
                  )}
                  {person.status === "Deactivated" && (
                    <button type="button" disabled={busy} onClick={() => setSwitching({ person, active: true })} className={rowButton}>
                      Reactivate<span className="sr-only"> {person.name}</span>
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!loading && (
        <p className="px-4 text-xs text-muted">
          An invite shows here only in the tab it was made in. The person appears as Active once they join.
        </p>
      )}

      {inviting && (
        <InviteDialog busy={busy} error={dialogError} onSave={sendInvite} onClose={() => setInviting(false)} />
      )}

      <ConfirmDialog
        open={Boolean(switching)}
        title={`${switching?.active ? "Reactivate" : "Deactivate"} ${switching?.person.name}?`}
        confirmLabel={switching?.active ? "Reactivate" : "Deactivate"}
        cancelLabel="Go back"
        busy={busy}
        onConfirm={confirmSwitch}
        onCancel={() => { if (!busy) setSwitching(null); }}
      >
        {switching?.active
          ? `They can log in again as ${roleLabel(switching.person.role)} with the same email and password.`
          : `They'll be signed out straight away and can't log in. Their past orders stay in the history, and you can reactivate them later.${
              switching?.person.role === "driver" ? " If they're out with an order, wait until they've marked it delivered." : ""
            }`}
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
