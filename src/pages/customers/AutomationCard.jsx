import React from "react";
import Switch from "../../components/ui/Switch";
import starIcon from "../../assets/icons/star.svg";
import userIcon from "../../assets/icons/user.svg";
import clockIcon from "../../assets/icons/clock-red.svg";
import giftIcon from "../../assets/icons/gift.svg";
import editIcon from "../../assets/icons/edit.svg";
import { sentText, timingLabel } from "./customerRules";

// One card in Figma's "Automated engagement" column (459:14945): icon,
// name, when it sends, an on/off switch, and how many went out.
// onToggle(on) only asks: the page confirms before turning on a message
// that goes to a group of customers (see CustomersPage).

const ICONS = { star: starIcon, user: userIcon, clock: clockIcon, gift: giftIcon };

const AutomationCard = ({ automation, busy, onToggle, onEdit }) => (
  <li className="flex flex-col gap-2 rounded-2xl bg-cream-light p-3.5">
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-cream">
        <img src={ICONS[automation.icon] ?? starIcon} alt="" width="18" height="18" />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-[15px] font-bold">{automation.name}</h3>
        <p className="truncate text-xs text-muted">{timingLabel(automation)}</p>
      </div>
      <Switch
        checked={automation.on}
        disabled={busy}
        label={`Send “${automation.name}” messages`}
        onChange={onToggle}
      />
    </div>
    <div className="flex items-center gap-2">
      <p className={`min-w-0 flex-1 text-xs font-bold ${automation.on ? "text-leaf" : "text-muted"}`}>
        {sentText(automation)}
      </p>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit “${automation.name}”`}
        className="inline-flex items-center gap-1 rounded text-xs font-bold text-tomato outline-none hover:underline focus-visible:ring-2 focus-visible:ring-tomato"
      >
        <img src={editIcon} alt="" width="13" height="13" />
        Edit
      </button>
    </div>
  </li>
);

export default AutomationCard;
