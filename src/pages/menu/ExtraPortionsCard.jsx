import React, { useId, useState } from "react";
import { formatNaira } from "../../lib/format";
import { setExtraPortionPrice, takesExtraPortions } from "../../lib/api";
import { ApiError, OfflineError } from "../../lib/request";
import { extraPriceProblem, parsePrice, priceText } from "./menuRules";

// "Extra portions": what one portion of a Rice & Pasta dish costs when it's
// added to another plate at the pickup counter (jollof rice with a portion
// of spaghetti), or on a custom plate (lib/customPlate), which only takes
// dishes that have this price. Admins only. Left empty, an extra portion
// costs the same as the dish.

const PriceRow = ({ dish, say }) => {
  const saved = dish.extraPortionPrice === null ? "" : priceText(dish.extraPortionPrice);
  // What's being typed; null shows the saved price.
  const [draft, setDraft] = useState(null);
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);
  const problemId = useId();
  const text = draft ?? saved;
  const changed = draft !== null && draft.trim() !== saved;

  const save = async (event) => {
    event.preventDefault();
    if (!changed || busy) return;
    const found = extraPriceProblem(text);
    if (found) {
      setProblem(found);
      return;
    }
    const price = text.trim() ? parsePrice(text) : null;
    setBusy(true);
    try {
      await setExtraPortionPrice(dish.id, price);
      say(
        price === null
          ? `An extra portion of ${dish.name} now costs the same as the dish`
          : `An extra portion of ${dish.name} is now ${formatNaira(price)}`,
      );
      // Keep showing the new price until the menu has reloaded with it.
      setDraft(price === null ? "" : priceText(price));
    } catch (error) {
      setProblem(
        error instanceof OfflineError
          ? "Couldn't save it. Check your connection and try again."
          : error instanceof ApiError && error.status < 500
            ? error.message
            : "Couldn't save it. Try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="border-t border-sand py-2.5 first:border-t-0">
      <form onSubmit={save} className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{dish.name}</p>
          <p className="text-xs text-muted">Full plate {formatNaira(dish.price)}</p>
        </div>
        {changed && (
          <button
            type="submit"
            disabled={busy}
            className="min-h-10 rounded-full bg-ink px-3 text-[13px] font-bold text-cream-light outline-none focus-visible:ring-2 focus-visible:ring-tomato focus-visible:ring-offset-2 disabled:opacity-50"
          >
            {busy ? "Saving…" : "Save"}
          </button>
        )}
        <label className="flex w-[104px] shrink-0 items-center gap-1 text-[13px] text-muted">
          <span aria-hidden="true">₦</span>
          <span className="sr-only">Extra portion price of {dish.name} in naira</span>
          <input
            inputMode="numeric"
            value={text}
            placeholder={priceText(dish.price)}
            disabled={busy}
            aria-invalid={Boolean(problem)}
            aria-describedby={problem ? problemId : undefined}
            onChange={(event) => {
              setDraft(event.target.value);
              setProblem(null);
            }}
            className={`h-10 w-full min-w-0 rounded-xl border-[1.5px] bg-cream-light px-3 text-right text-[15px] text-ink outline-none placeholder:text-muted/60 focus:border-ink focus-visible:ring-2 focus-visible:ring-tomato/40 ${
              problem ? "border-tomato" : "border-ink/40"
            }`}
          />
        </label>
      </form>
      {problem && (
        <p id={problemId} role="alert" className="mt-1 text-xs font-semibold text-tomato">
          {problem}
        </p>
      )}
    </li>
  );
};

const ExtraPortionsCard = ({ dishes, say }) => {
  const offered = dishes.filter(
    (dish) => takesExtraPortions(dish.category) && dish.stock !== "hidden",
  );
  if (offered.length === 0) return null;
  return (
    <section aria-labelledby="extra-portions-title" className="flex flex-col gap-3 rounded-[20px] bg-cream-light p-4">
      <div>
        <h2 id="extra-portions-title" className="font-display text-xl font-extrabold">
          Extra portions
        </h2>
        <p className="text-[13px] text-muted">
          What one portion costs on a "Build your own plate", here and on the website, or added to
          another Rice & Pasta plate at the pickup counter. Left empty, the dish can't go on a
          "Build your own plate", and as an extra it costs the same as the full plate.
        </p>
      </div>
      <ul className="flex flex-col">
        {offered.map((dish) => (
          <PriceRow key={dish.id} dish={dish} say={say} />
        ))}
      </ul>
    </section>
  );
};

export default ExtraPortionsCard;
