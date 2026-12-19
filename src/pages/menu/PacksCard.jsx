import React, { useState } from "react";
import Switch from "../../components/ui/Switch";
import { MENU_CATEGORIES, setCategoryNeedsPack } from "../../lib/api";
import { OfflineError } from "../../lib/request";
import { categoryPacks } from "./menuRules";

// "Take-away packs": which categories add a pack charge to each dish, at
// the counter and online. Admins only. The API keeps the setting per dish,
// so a switch changes every dish in the category; new dishes follow it.

const stateText = ({ state, on, total }) => {
  if (state === null) return "No dishes yet";
  if (state === "mixed") return `On for ${on} of ${total} dishes`;
  return state === "on" ? "Pack on every dish" : "No pack";
};

const PacksCard = ({ dishes, say }) => {
  // The category being changed, so its switch (and the others) wait.
  const [busy, setBusy] = useState(null);

  const change = async (category, on) => {
    setBusy(category);
    try {
      await setCategoryNeedsPack(category, on);
      say(on ? `${category} now adds a take-away pack` : `${category} no longer adds a pack`);
    } catch (error) {
      say(
        error instanceof OfflineError
          ? "Couldn't change it. Check your connection and try again."
          : "Couldn't change every dish. Try again.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby="packs-title" className="flex flex-col gap-3 rounded-[20px] bg-cream-light p-4">
      <div>
        <h2 id="packs-title" className="font-display text-xl font-extrabold">
          Take-away packs
        </h2>
        <p className="text-[13px] text-muted">
          Dishes in a category that's on add a pack charge each, at the counter and online. New
          dishes follow their category.
        </p>
      </div>
      {MENU_CATEGORIES.length ? (
        <ul className="flex flex-col">
          {MENU_CATEGORIES.map((category) => {
            const packs = categoryPacks(dishes, category);
            return (
              <li key={category} className="flex items-center gap-3 border-t border-sand py-2.5 first:border-t-0">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{category}</p>
                  <p className="text-xs text-muted">
                    {busy === category ? "Saving…" : stateText(packs)}
                  </p>
                </div>
                <Switch
                  checked={packs.state === "on"}
                  onChange={(on) => change(category, on)}
                  disabled={packs.state === null || busy !== null}
                  label={`Take-away pack for ${category}`}
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted">Add a category with your first dish.</p>
      )}
    </section>
  );
};

export default PacksCard;
