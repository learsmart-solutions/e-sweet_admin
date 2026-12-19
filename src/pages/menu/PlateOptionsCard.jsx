import React, { useEffect, useId, useRef, useState } from "react";
import Switch from "../../components/ui/Switch";
import { buttonStyles } from "../../components/buttonStyles";
import { formatNaira } from "../../lib/format";
import {
  PLATE_CATEGORIES,
  ValidationError,
  addOption,
  isPlateCategory,
  saveOption,
  saveOptionGroup,
  setGroupOnDishes,
  setOptionStock,
  setUpPlateGroups,
} from "../../lib/api";
import { OfflineError } from "../../lib/request";
import plusIcon from "../../assets/icons/plus.svg";
import {
  MAX_OPTION_NAME,
  groupRuleText,
  optionProblem,
  parsePrice,
  plateDishes,
  priceText,
  singularOf,
} from "./menuRules";

// "Sides & proteins" on Menu and stock: the shared groups customers pick
// from when they add a plate (Rice & Pasta, Swallow & Soup). Admins add
// choices and their extra price, switch one to sold out (on every dish at
// once), change a group's rule and put a group on every plate dish. Which
// groups each dish offers is also on its Edit dish panel. Everyone else
// sees the list read-only.
//
//   groups   the groups (admins: fetchOptionGroups, archived included;
//            others: groupsFromMenu)
//   dishes   the menu, for "on 3 of 9 plate dishes"
//   say      say(message, tone) shows a toast

const failed = (error, what) =>
  error instanceof OfflineError
    ? `Couldn't ${what}. Check your connection and try again.`
    : error instanceof ValidationError
      ? error.message
      : `Couldn't ${what}. Try again.`;

const smallButton =
  "rounded-full px-2.5 py-1 text-[13px] font-bold outline-none hover:bg-sand focus-visible:ring-2 focus-visible:ring-tomato disabled:opacity-50";

const fieldClass = (invalid) =>
  `h-10 rounded-xl border-[1.5px] bg-cream-light px-3 text-[15px] outline-none focus:border-ink focus-visible:ring-2 focus-visible:ring-tomato/40 ${
    invalid ? "border-tomato" : "border-ink/40"
  }`;

// Name and "+₦" price, for adding a choice or editing one.
const OptionForm = ({ initial, others, suggestions = [], submitLabel, onSubmit, onCancel, onRemove }) => {
  const [name, setName] = useState(initial?.name ?? "");
  const [price, setPrice] = useState(initial ? priceText(initial.price) : "");
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);
  const nameRef = useRef(null);
  const uid = useId();

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    const found = optionProblem({ name, price }, others);
    if (found) {
      setProblem(found);
      return;
    }
    setBusy(true);
    try {
      await onSubmit({ name: name.trim(), price: price.trim() ? parsePrice(price) : 0 });
    } catch (error) {
      setProblem(failed(error, "save it"));
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onCancel();
        }
      }}
      className="flex flex-col gap-1.5 rounded-xl bg-cream p-2.5"
    >
      <div className="flex items-center gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Name</span>
          <input
            ref={nameRef}
            list={suggestions.length ? `${uid}-names` : undefined}
            value={name}
            maxLength={MAX_OPTION_NAME + 10}
            placeholder="Name"
            aria-invalid={Boolean(problem)}
            aria-describedby={problem ? `${uid}-problem` : undefined}
            onChange={(event) => {
              const next = event.target.value;
              setName(next);
              setProblem(null);
              // Picking a Sides dish fills in its menu price to start from.
              const match = suggestions.find((entry) => entry.name.toLowerCase() === next.trim().toLowerCase());
              if (match && !price) setPrice(priceText(match.price));
            }}
            className={`${fieldClass(Boolean(problem))} w-full`}
          />
        </label>
        {suggestions.length > 0 && (
          <datalist id={`${uid}-names`}>
            {suggestions.map((entry) => (
              <option key={entry.name} value={entry.name} />
            ))}
          </datalist>
        )}
        <label className="flex w-[104px] shrink-0 items-center gap-1 text-[13px] text-muted">
          <span aria-hidden="true" className="whitespace-nowrap">+₦</span>
          <span className="sr-only">Extra price in naira</span>
          <input
            inputMode="numeric"
            value={price}
            placeholder="0"
            onChange={(event) => {
              setPrice(event.target.value);
              setProblem(null);
            }}
            onBlur={() => {
              const value = parsePrice(price);
              if (!Number.isNaN(value)) setPrice(priceText(value));
            }}
            className={`${fieldClass(false)} w-full min-w-0 text-right`}
          />
        </label>
      </div>
      {problem && (
        <p id={`${uid}-problem`} role="alert" className="text-xs font-semibold text-tomato">
          {problem}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="submit" disabled={busy} className={`${buttonStyles.ink} px-4 py-2 text-sm`}>
          {busy ? "Saving…" : submitLabel}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className={smallButton}>
          Cancel
        </button>
        {onRemove && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onRemove();
              } catch (error) {
                setProblem(failed(error, "remove it"));
                setBusy(false);
              }
            }}
            className={`${smallButton} ml-auto text-tomato hover:bg-tomato/10`}
          >
            Remove
          </button>
        )}
      </div>
    </form>
  );
};

// "Customer must pick" and "Can pick up to", for a group's rule.
const RuleForm = ({ group, onSave, onCancel }) => {
  const [min, setMin] = useState(group.min);
  const [max, setMax] = useState(group.max);
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);
  const uid = useId();
  const choices = [1, 2, 3, 4, 5, 6];

  const save = async (event) => {
    event.preventDefault();
    if (max !== null && max < min) {
      setProblem("The most they can pick can't be fewer than they must pick.");
      return;
    }
    setBusy(true);
    try {
      await onSave({ min, max });
    } catch (error) {
      setProblem(failed(error, "change the rule"));
      setBusy(false);
    }
  };

  const select = "h-10 rounded-xl border-[1.5px] border-ink/40 bg-cream-light px-2 text-[15px] outline-none focus:border-ink";
  return (
    <form onSubmit={save} className="flex flex-col gap-2 rounded-xl bg-cream p-2.5">
      <div className="flex flex-wrap gap-3">
        <label className="flex flex-col gap-1 text-[13px] font-bold" htmlFor={`${uid}-min`}>
          Customer must pick
          <select
            id={`${uid}-min`}
            value={min}
            onChange={(event) => {
              setMin(Number(event.target.value));
              setProblem(null);
            }}
            className={select}
          >
            <option value={0}>None (optional)</option>
            {choices.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[13px] font-bold" htmlFor={`${uid}-max`}>
          Can pick up to
          <select
            id={`${uid}-max`}
            value={max ?? "any"}
            onChange={(event) => {
              setMax(event.target.value === "any" ? null : Number(event.target.value));
              setProblem(null);
            }}
            className={select}
          >
            {choices.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
            <option value="any">No limit</option>
          </select>
        </label>
      </div>
      {problem && (
        <p role="alert" className="text-xs font-semibold text-tomato">
          {problem}
        </p>
      )}
      <div className="flex gap-1.5">
        <button type="submit" disabled={busy} className={`${buttonStyles.ink} px-4 py-2 text-sm`}>
          {busy ? "Saving…" : "Save rule"}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className={smallButton}>
          Cancel
        </button>
      </div>
    </form>
  );
};

const GroupBlock = ({ group, canEdit, plates, sideDishes, say }) => {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingRule, setEditingRule] = useState(false);
  const [busyIds, setBusyIds] = useState(() => new Set());
  const [spreading, setSpreading] = useState(false);
  const singular = singularOf(group.label);

  const live = group.options.filter((option) => option.stock !== "hidden");
  const removed = group.options.filter((option) => option.stock === "hidden");
  const onCount = plates.filter((dish) => group.dishIds.includes(dish.id)).length;
  const missing = plates.filter((dish) => !group.dishIds.includes(dish.id));
  const noneOnSale = live.every((option) => option.stock === "sold-out");

  const withBusy = async (id, work) => {
    setBusyIds((current) => new Set(current).add(id));
    try {
      await work();
    } finally {
      setBusyIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  };

  const changeStock = (option, stock) =>
    withBusy(option.id, async () => {
      try {
        await setOptionStock(option.id, stock);
        say(
          stock === "sold-out"
            ? `${option.name} is sold out on every dish until midnight`
            : stock === "hidden"
              ? `${option.name} removed`
              : `${option.name} is back`,
        );
      } catch (error) {
        say(failed(error, `update ${option.name}`), "error");
      }
    });

  const putOnAll = async () => {
    setSpreading(true);
    try {
      const count = await setGroupOnDishes(group.id, missing.map((dish) => dish.id), true);
      say(`${group.label} added to ${count} ${count === 1 ? "dish" : "dishes"}`);
    } catch (error) {
      say(failed(error, `add ${group.label} to every dish`), "error");
    } finally {
      setSpreading(false);
    }
  };

  return (
    <section aria-label={group.label} className="flex flex-col gap-2 border-t border-sand pt-3 first:border-t-0 first:pt-0">
      <div className="flex items-center gap-2">
        <h3 className="flex-1 font-display text-lg font-extrabold">{group.label}</h3>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
            group.min > 0 ? "bg-tomato text-cream-light" : "bg-sand text-ink"
          }`}
        >
          {groupRuleText(group)}
        </span>
        {canEdit && !editingRule && (
          <button
            type="button"
            onClick={() => setEditingRule(true)}
            aria-label={`Change the rule for ${group.label}`}
            className={smallButton}
          >
            Rule
          </button>
        )}
      </div>

      {editingRule && (
        <RuleForm
          group={group}
          onCancel={() => setEditingRule(false)}
          onSave={async (rule) => {
            await saveOptionGroup(group.id, rule);
            setEditingRule(false);
            say(`${group.label}: ${groupRuleText(rule).toLowerCase()}`);
          }}
        />
      )}

      {canEdit && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
          <span>
            On {onCount} of {plates.length} plate {plates.length === 1 ? "dish" : "dishes"}
          </span>
          {missing.length > 0 && (
            <button
              type="button"
              onClick={putOnAll}
              disabled={spreading || live.length === 0}
              title={live.length === 0 ? `Add a ${singular} first` : undefined}
              className="font-bold text-tomato outline-none hover:underline focus-visible:ring-2 focus-visible:ring-tomato disabled:opacity-50 disabled:no-underline"
            >
              {spreading ? "Adding…" : `Add to ${missing.length === plates.length ? "all" : `the other ${missing.length}`}`}
            </button>
          )}
        </div>
      )}

      {group.min > 0 && live.length > 0 && noneOnSale && (
        <p className="rounded-xl bg-tomato/10 px-3 py-2 text-[13px] text-tomato">
          Every {singular} is sold out, so dishes that need one show as sold out.
        </p>
      )}

      {live.length === 0 && !adding && (
        <p className="text-[13px] text-muted">
          {canEdit ? `No ${group.label.toLowerCase()} yet. Add the first ${singular}.` : `No ${group.label.toLowerCase()} today.`}
        </p>
      )}

      {live.length > 0 && (
        <ul className="flex flex-col">
          {live.map((option) => {
            const inStock = option.stock !== "sold-out";
            if (editingId === option.id) {
              return (
                <li key={option.id} className="py-1">
                  <OptionForm
                    initial={option}
                    others={group.options.filter((entry) => entry.id !== option.id)}
                    submitLabel="Save"
                    onCancel={() => setEditingId(null)}
                    onSubmit={async (values) => {
                      await saveOption(option.id, values);
                      setEditingId(null);
                      say(`${values.name} saved`);
                    }}
                    onRemove={async () => {
                      await setOptionStock(option.id, "hidden");
                      setEditingId(null);
                      say(`${option.name} removed`);
                    }}
                  />
                </li>
              );
            }
            return (
              <li key={option.id} className="flex min-h-11 items-center gap-2.5 py-1">
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-[15px] font-semibold ${inStock ? "" : "text-muted line-through"}`}>
                    {option.name}
                  </p>
                  <p className="text-xs text-muted">
                    {option.price > 0 ? `+${formatNaira(option.price)}` : "No extra cost"}
                    {!inStock && <span className="font-semibold text-tomato"> · Sold out today</span>}
                  </p>
                </div>
                {canEdit ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditingId(option.id)}
                      aria-label={`Edit ${option.name}`}
                      className={smallButton}
                    >
                      Edit
                    </button>
                    <Switch
                      checked={inStock}
                      disabled={busyIds.has(option.id)}
                      label={`${option.name} in stock`}
                      onChange={(next) => changeStock(option, next ? "in-stock" : "sold-out")}
                    />
                  </>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {canEdit &&
        (adding ? (
          <OptionForm
            others={group.options}
            suggestions={sideDishes}
            submitLabel={`Add ${singular}`}
            onCancel={() => setAdding(false)}
            onSubmit={async (values) => {
              await addOption(group.id, values);
              setAdding(false);
              say(`${values.name} added to ${group.label}`);
            }}
          />
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex w-fit items-center gap-1.5 rounded-full px-1 py-1 text-sm font-bold text-tomato outline-none hover:underline focus-visible:ring-2 focus-visible:ring-tomato"
          >
            <img src={plusIcon} alt="" width="14" height="14" />
            Add a {singular}
          </button>
        ))}

      {canEdit && removed.length > 0 && (
        <details className="text-[13px]">
          <summary className="cursor-pointer font-bold text-muted">Removed ({removed.length})</summary>
          <ul className="mt-1 flex flex-col">
            {removed.map((option) => (
              <li key={option.id} className="flex min-h-10 items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-muted">{option.name}</span>
                <button
                  type="button"
                  disabled={busyIds.has(option.id)}
                  onClick={() => changeStock(option, "in-stock")}
                  className={smallButton}
                >
                  Put back
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
};

const PlateOptionsCard = ({ status, groups, dishes, canEdit, onRetry, say }) => {
  const [settingUp, setSettingUp] = useState(false);
  const live = (groups ?? []).filter((group) => !group.archived);
  const plates = plateDishes(dishes ?? [], isPlateCategory);
  // Dishes in the Sides category, so "Fried plantain" can be picked as a
  // side with its menu price to start from.
  const sideDishes = (dishes ?? [])
    .filter((dish) => /^sides?$/i.test(dish.category.trim()))
    .map((dish) => ({ name: dish.name, price: dish.price }));

  const setUp = async () => {
    setSettingUp(true);
    try {
      await setUpPlateGroups();
      say("Protein and Sides are ready. Add the choices next.");
    } catch (error) {
      say(failed(error, "set them up"), "error");
    } finally {
      setSettingUp(false);
    }
  };

  let body;
  if (status === "loading") {
    body = <div className="h-24 animate-pulse rounded-xl bg-sand/60" />;
  } else if (status === "offline" || status === "error") {
    body = (
      <div className="flex flex-col items-start gap-2">
        <p className="text-sm text-muted">
          {status === "offline" ? "You're offline." : "Couldn't load the sides and proteins."}
        </p>
        <button type="button" onClick={onRetry} className={`${buttonStyles.ghost} px-4 py-2 text-sm`}>
          Try again
        </button>
      </div>
    );
  } else if (!live.length) {
    body = canEdit ? (
      <div className="flex flex-col items-start gap-2.5">
        <p className="text-sm text-muted">
          Start with a Protein (customers pick 1) and Sides (up to 3). You can change both rules
          later.
        </p>
        <button type="button" onClick={setUp} disabled={settingUp} className={`${buttonStyles.ink} px-4 py-2.5 text-sm`}>
          {settingUp ? "Setting up…" : "Set up Protein and Sides"}
        </button>
      </div>
    ) : (
      <p className="text-sm text-muted">No dish has sides or proteins yet.</p>
    );
  } else {
    body = live.map((group) => (
      <GroupBlock
        key={group.id}
        group={group}
        canEdit={canEdit}
        plates={plates}
        sideDishes={sideDishes}
        say={say}
      />
    ));
  }

  return (
    <section aria-labelledby="plate-options-title" className="flex flex-col gap-3 rounded-[20px] bg-cream-light p-4">
      <div>
        <h2 id="plate-options-title" className="font-display text-xl font-extrabold">
          Sides &amp; proteins
        </h2>
        <p className="text-[13px] text-muted">
          Customers pick these when they add a {PLATE_CATEGORIES.join(" or ")} dish. Sold out
          here is sold out on every dish.
        </p>
      </div>
      {body}
    </section>
  );
};

export default PlateOptionsCard;
