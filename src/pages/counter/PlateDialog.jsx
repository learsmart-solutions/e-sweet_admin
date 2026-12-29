import React, { useId, useState } from "react";
import { buttonStyles } from "../../components/buttonStyles";
import { formatNaira } from "../../lib/format";
import { PORTION_LIMITS } from "../../lib/customPlate";
import Switch from "../../components/ui/Switch";
import plusIcon from "../../assets/icons/plus.svg";
import utensilsIcon from "../../assets/icons/utensils.svg";
import CounterModal from "./CounterModal";
import {
  EXTRA_LIMITS,
  addPortion,
  choicesFor,
  dishNeedsPack,
  emptyPlate,
  extrasSummary,
  isAvailable,
  isCustomPlate,
  plateComplete,
  platePrice,
  plateSummary,
  portionsOf,
  proteinRule,
  removePortion,
  ruleText,
  sideRule,
  togglePick,
} from "./counterRules";

// Figma "Admin · Pickup counter · Plate options" (708:18930, 708:19138).
// Each plate of a dish gets its own protein, sides and note. Opens with the
// dish's plates already on the ticket; `startAt` is the plate being edited
// (a new empty plate when the tile was tapped).

const Tick = () => (
  <svg viewBox="0 0 12 12" width="12" height="12" fill="none" aria-hidden="true">
    <path d="m2.5 6.2 2.3 2.3 4.7-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const Chevron = ({ open }) => (
  <svg
    viewBox="0 0 12 12"
    width="12"
    height="12"
    fill="none"
    aria-hidden="true"
    className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
  >
    <path d="m2.5 4.5 3.5 3.5 3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// `soldOut` and `disabled` are different: a side can be unavailable just
// because 3 are already picked, and staff mustn't tell the customer it's
// sold out. Only `soldOut` shows the label and strikethrough.
//
// A picked choice in a group that allows more than one pick gets − and +
// for portions (2× Chicken). Each portion is charged and counts toward the
// group's limit, so + stops when the group is full.
const stepClass =
  "grid size-9 place-items-center rounded-full bg-sand text-lg leading-none font-bold outline-none hover:bg-ink hover:text-cream-light focus-visible:ring-2 focus-visible:ring-tomato disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-sand disabled:hover:text-ink";

const OptionRow = ({
  type,
  name,
  label,
  checked,
  disabled,
  soldOut = false,
  price,
  portions = 0,
  portionsAllowed = false,
  canAddPortion = false,
  onChange,
  onAddPortion,
  onRemovePortion,
}) => (
  <div
    className={`flex min-h-12 flex-wrap items-center gap-x-2 rounded-[14px] border px-3.5 text-[15px] ${
      disabled
        ? "border-sand/70 text-muted"
        : checked
          ? "border-2 border-tomato bg-cream-light font-semibold"
          : "border-sand bg-cream-light hover:border-ink/40"
    }`}
  >
    <label
      className={`flex min-h-12 min-w-0 grow basis-[200px] items-center gap-3 ${disabled ? "cursor-not-allowed" : "cursor-pointer"}`}
    >
      <input
        type={type}
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="size-[18px] shrink-0 accent-tomato"
      />
      <span className={`min-w-0 flex-1 leading-tight ${soldOut ? "line-through" : ""}`}>{label}</span>
      {soldOut && <span className="text-xs font-semibold text-tomato no-underline">Sold out</span>}
      <span className="text-[13px] whitespace-nowrap text-muted">+{formatNaira(price * Math.max(1, portions))}</span>
    </label>
    {checked && portionsAllowed && (
      <div role="group" aria-label={`Portions of ${label}`} className="ml-auto flex items-center gap-1 py-1">
        <button type="button" onClick={onRemovePortion} aria-label={`One portion less of ${label}`} className={stepClass}>
          −
        </button>
        <span aria-live="polite" className="w-6 text-center text-[15px] font-bold">
          {portions}
        </span>
        <button
          type="button"
          onClick={onAddPortion}
          disabled={!canAddPortion}
          aria-label={`One more portion of ${label}`}
          className={stepClass}
        >
          +
        </button>
      </div>
    )}
  </div>
);

const PlateDialog = ({ dish, initialPlates, startAt, packPrice, editingExisting, onSave, onRemoveDish, onClose }) => {
  const [plates, setPlates] = useState(initialPlates);
  const [active, setActive] = useState(startAt);
  const [extrasOpen, setExtrasOpen] = useState(false);

  const plate = plates[active];
  // A custom plate offers what the dishes on it do.
  const custom = isCustomPlate(dish);
  const choices = choicesFor(dish, plate);
  const proteins = choices.proteins ?? [];
  const sides = choices.extras ?? [];
  const extraPortions = dish.extraPortions ?? [];
  const extrasPicked = extrasSummary(dish, plate);
  // How many of each the menu needs and allows (max 1: picking swaps).
  const proteinLimits = proteinRule(choices);
  const sideLimits = sideRule(choices);
  const allComplete = plates.every((p) => plateComplete(dish, p));
  const total = plates.reduce((sum, p) => sum + platePrice(dish, p), 0);

  const updatePlate = (patch) =>
    setPlates((current) => current.map((p, i) => (i === active ? { ...p, ...patch } : p)));

  const togglePortion = (portionId) =>
    updatePlate({ portionIds: togglePick(plate.portionIds, portionId, PORTION_LIMITS) });

  const toggleProtein = (proteinId) =>
    updatePlate({ proteinIds: togglePick(plate.proteinIds, proteinId, proteinLimits) });

  const toggleSide = (sideId) =>
    updatePlate({ sideIds: togglePick(plate.sideIds, sideId, sideLimits) });

  const toggleExtra = (extraId) =>
    updatePlate({ extraIds: togglePick(plate.extraIds, extraId, EXTRA_LIMITS) });

  // − and + on a picked choice (see OptionRow).
  const portionProps = (field, id, limits) => ({
    portions: portionsOf(plate[field], id),
    portionsAllowed: limits.max !== 1,
    canAddPortion: limits.max === null || plate[field].length < limits.max,
    onAddPortion: () => updatePlate({ [field]: addPortion(plate[field], id, limits) }),
    onRemovePortion: () => updatePlate({ [field]: removePortion(plate[field], id) }),
  });

  const addPlate = () => {
    setPlates((current) => [...current, emptyPlate()]);
    setActive(plates.length);
  };

  const removePlate = () => {
    setPlates((current) => current.filter((_, i) => i !== active));
    setActive((i) => Math.max(0, i - 1));
  };

  // Left / Right (and Home / End) move between plate tabs.
  const tabIdBase = useId();
  const onTabKey = (event) => {
    const last = plates.length - 1;
    const to =
      event.key === "ArrowRight" ? (active === last ? 0 : active + 1)
      : event.key === "ArrowLeft" ? (active === 0 ? last : active - 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : null;
    if (to === null) return;
    event.preventDefault();
    setActive(to);
    document.getElementById(`${tabIdBase}-tab-${to}`)?.focus();
  };

  const sameAsFirst = () => {
    const { portionIds, proteinIds, sideIds, extraIds, ownPack } = plates[0];
    updatePlate({
      portionIds: [...portionIds],
      proteinIds: [...proteinIds],
      sideIds: [...sideIds],
      extraIds: [...extraIds],
      ownPack,
    });
  };

  const count = plates.length;
  const saveLabel = editingExisting
    ? "Update ticket"
    : `Add ${count} plate${count === 1 ? "" : "s"} to ticket`;

  return (
    <CounterModal
      open
      onClose={onClose}
      width={600}
      header={
        <div className="flex items-center gap-3">
          <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-[14px] bg-sand">
            <img src={dish.image} alt="" width="52" height="52" className="size-[52px] object-cover" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate font-display text-[22px] font-extrabold">{dish.tileName ?? dish.name}</h2>
            <p className="text-[13px] text-muted">
              {custom
                ? "Pick any portions, protein and sides. A main dish isn't required"
                : `${formatNaira(dish.price)} a plate`}
              {!custom &&
                (proteins.length > 0 || sides.length > 0) &&
                ` · choose the ${proteins.length ? "protein and " : ""}sides for each plate`}
            </p>
          </div>
        </div>
      }
      footer={
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted">
              {count} plate{count === 1 ? "" : "s"}
            </p>
            <p className="font-display text-2xl font-extrabold">{formatNaira(total)}</p>
          </div>
          {editingExisting && (
            <button
              type="button"
              onClick={onRemoveDish}
              className="rounded-full px-3 py-2 text-sm font-bold text-tomato outline-none hover:bg-tomato/10 focus-visible:ring-2 focus-visible:ring-tomato"
            >
              {/* Removes every plate of this dish, so say so. */}
              {initialPlates.length > 1 ? `Remove all ${initialPlates.length} plates` : "Remove from ticket"}
            </button>
          )}
          <button type="button" onClick={onClose} className={`${buttonStyles.ghost} py-3.5`}>
            Cancel
          </button>
          <button
            type="button"
            disabled={!allComplete}
            onClick={() => onSave(plates)}
            className={`${buttonStyles.red} py-3.5`}
          >
            {saveLabel}
          </button>
        </div>
      }
    >
      {/* Plate tabs: only the plates are tabs (arrow keys move between
          them); "Add another plate" is a separate button after the list. */}
      <div className="flex flex-wrap gap-2.5">
      <div
        role="tablist"
        aria-label="Plates"
        onKeyDown={onTabKey}
        className="contents"
      >
        {plates.map((p, i) => {
          const selected = i === active;
          const done = plateComplete(dish, p);
          return (
            <button
              key={i}
              id={`${tabIdBase}-tab-${i}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${tabIdBase}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(i)}
              className={`flex min-h-14 min-w-[150px] flex-1 flex-col items-start justify-center rounded-[14px] px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-tomato focus-visible:ring-offset-2 ${
                selected
                  ? "bg-ink text-cream-light"
                  : done
                    ? "border-2 border-leaf bg-cream-light"
                    : "border-2 border-tomato bg-cream-light"
              }`}
            >
              <span className="flex w-full items-center gap-2 text-[15px] font-bold">
                Plate {i + 1}
                {selected ? (
                  <span className="ml-auto rounded-full bg-tomato px-2 py-0.5 text-[10px] font-bold text-cream-light">
                    Editing
                  </span>
                ) : done ? (
                  <span className="ml-auto grid size-5 place-items-center rounded-full bg-leaf text-cream-light">
                    <Tick />
                  </span>
                ) : null}
              </span>
              <span className={`max-w-full truncate text-xs ${selected ? "text-sun" : "text-muted"}`}>
                {plateSummary(dish, p)}
              </span>
            </button>
          );
        })}
      </div>
        <button
          type="button"
          onClick={addPlate}
          className="flex min-h-14 min-w-[150px] flex-1 items-center justify-center gap-2 rounded-[14px] border-2 border-dashed border-ink/30 text-sm font-bold outline-none hover:border-ink/60 focus-visible:ring-2 focus-visible:ring-tomato"
        >
          <img src={plusIcon} alt="" width="16" height="16" className="brightness-0" />
          Add another plate
        </button>
      </div>

      <div
        role="tabpanel"
        id={`${tabIdBase}-panel`}
        aria-labelledby={`${tabIdBase}-tab-${active}`}
        className="grid gap-5 sm:grid-cols-2"
      >
        {custom && (
          <fieldset className="flex flex-col gap-2 sm:col-span-2">
            <legend className="mb-2 flex w-full items-center justify-between">
              <span className="font-display text-base font-extrabold">Main dish</span>
              <span className="rounded-full bg-sand px-2 py-0.5 text-[11px] font-bold">
                {ruleText(PORTION_LIMITS)}
              </span>
            </legend>
            {dish.portions.map((portion) => {
              const checked = plate.portionIds.includes(portion.id);
              return (
                <OptionRow
                  key={portion.id}
                  type="checkbox"
                  label={portion.name}
                  price={portion.price}
                  checked={checked}
                  // Sold out since it was picked: it can still be taken off.
                  disabled={!checked && (!isAvailable(portion) || plate.portionIds.length >= PORTION_LIMITS.max)}
                  soldOut={!isAvailable(portion)}
                  onChange={() => togglePortion(portion.id)}
                  {...portionProps("portionIds", portion.id, PORTION_LIMITS)}
                />
              );
            })}
          </fieldset>
        )}

        {/* On by default; off when the customer brought their own pack. */}
        {dishNeedsPack(choices) && (
          <div className="flex min-h-14 items-center gap-3 rounded-[14px] bg-cream px-3.5 py-2 sm:col-span-2">
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-bold">Take-away pack</p>
              <p className="text-[13px] text-muted">
                {plate.ownPack ? "Customer's own pack · no charge" : `+${formatNaira(packPrice)}`}
              </p>
            </div>
            <Switch
              checked={!plate.ownPack}
              onChange={(on) => updatePlate({ ownPack: !on })}
              label={`Take-away pack for Plate ${active + 1}`}
            />
          </div>
        )}

        {proteins.length > 0 && (
          <fieldset className="flex min-w-0 flex-col gap-2">
            <legend className="mb-2 flex w-full items-center justify-between">
              <span className="font-display text-base font-extrabold">Protein</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  proteinLimits.min > 0 ? "bg-tomato text-cream-light" : "bg-sand"
                }`}
              >
                {ruleText(proteinLimits)}
              </span>
            </legend>
            {proteins.map((protein) => {
              const checked = plate.proteinIds.includes(protein.id);
              // With one allowed a tap swaps the pick, so nothing is "full".
              const full =
                !checked &&
                proteinLimits.max !== null &&
                proteinLimits.max > 1 &&
                plate.proteinIds.length >= proteinLimits.max;
              return (
                <OptionRow
                  key={protein.id}
                  type="checkbox"
                  label={protein.name}
                  price={protein.price}
                  checked={checked}
                  disabled={!isAvailable(protein) || full}
                  soldOut={!isAvailable(protein)}
                  onChange={() => toggleProtein(protein.id)}
                  {...portionProps("proteinIds", protein.id, proteinLimits)}
                />
              );
            })}
          </fieldset>
        )}

        {sides.length > 0 && (
          <fieldset className={`flex min-w-0 flex-col gap-2 ${proteins.length ? "" : "sm:col-span-2"}`}>
            <legend className="mb-2 flex w-full items-center justify-between">
              <span className="font-display text-base font-extrabold">Sides</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  sideLimits.min > 0 ? "bg-tomato text-cream-light" : "bg-sand"
                }`}
              >
                {ruleText(sideLimits)}
              </span>
            </legend>
            {sides.map((side) => {
              const checked = plate.sideIds.includes(side.id);
              const full =
                !checked &&
                sideLimits.max !== null &&
                sideLimits.max > 1 &&
                plate.sideIds.length >= sideLimits.max;
              return (
                <OptionRow
                  key={side.id}
                  type="checkbox"
                  label={side.name}
                  price={side.price}
                  checked={checked}
                  disabled={!isAvailable(side) || full}
                  soldOut={!isAvailable(side)}
                  onChange={() => toggleSide(side.id)}
                  {...portionProps("sideIds", side.id, sideLimits)}
                />
              );
            })}
          </fieldset>
        )}

        {/* Other Rice & Pasta dishes on the same plate. Folded away, so the
            list doesn't lengthen every plate. */}
        {extraPortions.length > 0 && (
          <div className="flex flex-col gap-2 sm:col-span-2">
            <button
              type="button"
              aria-expanded={extrasOpen}
              aria-controls={`${tabIdBase}-extras`}
              onClick={() => setExtrasOpen((open) => !open)}
              className="flex min-h-12 items-center gap-2 rounded-[14px] border border-ink/20 px-3.5 text-left outline-none hover:border-ink/60 focus-visible:ring-2 focus-visible:ring-tomato"
            >
              <img src={plusIcon} alt="" width="16" height="16" className="brightness-0" />
              <span className="text-[15px] font-bold">Extra portion</span>
              <span className="min-w-0 flex-1 truncate text-right text-[13px] text-tomato">
                {extrasPicked}
              </span>
              <Chevron open={extrasOpen} />
            </button>
            {extrasOpen && (
              <div
                id={`${tabIdBase}-extras`}
                role="group"
                aria-label="Extra portion"
                className="flex max-h-72 flex-col gap-2 overflow-y-auto"
              >
                {extraPortions.map((extra) => (
                  <OptionRow
                    key={extra.id}
                    type="checkbox"
                    label={extra.name}
                    price={extra.price}
                    checked={plate.extraIds.includes(extra.id)}
                    disabled={!isAvailable(extra)}
                    soldOut={!isAvailable(extra)}
                    onChange={() => toggleExtra(extra.id)}
                    {...portionProps("extraIds", extra.id, EXTRA_LIMITS)}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {active > 0 && (
          <button
            type="button"
            onClick={sameAsFirst}
            className="min-h-10 rounded-full border-[1.5px] border-ink/30 bg-cream px-3.5 text-[13px] font-bold outline-none hover:border-ink focus-visible:ring-2 focus-visible:ring-tomato"
          >
            Same as Plate 1
          </button>
        )}
        {plates.length > 1 && (
          <button
            type="button"
            onClick={removePlate}
            className="min-h-10 rounded-full px-3 text-[13px] font-bold text-tomato outline-none hover:bg-tomato/10 focus-visible:ring-2 focus-visible:ring-tomato"
          >
            Remove Plate {active + 1}
          </button>
        )}
        <label className="flex min-h-11 min-w-[220px] flex-1 items-center gap-2 rounded-xl bg-cream px-3.5 focus-within:ring-2 focus-within:ring-tomato">
          <img src={utensilsIcon} alt="" width="16" height="16" className="size-4" />
          <span className="sr-only">Note for Plate {active + 1}</span>
          <input
            type="text"
            value={plate.note}
            onChange={(event) => updatePlate({ note: event.target.value })}
            placeholder={`Note for Plate ${active + 1} (optional)`}
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
          />
        </label>
      </div>
    </CounterModal>
  );
};

export default PlateDialog;
