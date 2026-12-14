import React, { useCallback, useMemo, useState } from "react";
import PageHeader from "../../components/PageHeader";
import EmptyState from "../../components/EmptyState";
import DishRow from "../../components/ui/DishRow";
import Switch from "../../components/ui/Switch";
import Toast from "../../components/ui/Toast";
import { buttonStyles } from "../../components/buttonStyles";
import useRequest from "../../hooks/useRequest";
import { MENU_CATEGORIES, fetchMenu, setDishStock, setOptionStock } from "../../lib/api";
import { OfflineError } from "../../lib/request";
import clockIcon from "../../assets/icons/clock.svg";
import searchIcon from "../../assets/icons/search.svg";
import DishPanel from "./DishPanel";
import {
  canEditMenu,
  categoryCounts,
  filterDishes,
  menuOptions,
  menuSummary,
} from "./menuRules";

// Figma "Admin · Menu and stock" (449:12372) and the chef's version
// (735:19656). Admins switch dishes to sold out (until Lagos midnight) and
// add and edit dishes; everyone else sees the menu read-only.

const changeFailed = (error, what) =>
  error instanceof OfflineError
    ? `Couldn't update ${what}. Check your connection and try again.`
    : `Couldn't update ${what}. Try again.`;

// A switch that answers straight away while the change saves. `overrides`
// holds what was asked for; it's dropped once the data agrees (or on error).
const useOptimisticStock = (items, getStock) => {
  const [overrides, setOverrides] = useState({});
  const [busy, setBusy] = useState(() => new Set());

  // New data in: drop the overrides it now agrees with. Done while
  // rendering (React's "adjust state when a prop changes"), not in an
  // effect, so the switch never flickers back.
  const [seenItems, setSeenItems] = useState(items);
  if (items !== seenItems) {
    setSeenItems(items);
    if (items) {
      const next = { ...overrides };
      let dropped = false;
      Object.entries(overrides).forEach(([id, stock]) => {
        const item = items.find((entry) => entry.id === id);
        if (!item || getStock(item) === stock) {
          delete next[id];
          dropped = true;
        }
      });
      if (dropped) setOverrides(next);
    }
  }

  const run = async (id, stock, request) => {
    setOverrides((current) => ({ ...current, [id]: stock }));
    setBusy((current) => new Set(current).add(id));
    try {
      return await request();
    } catch (error) {
      setOverrides((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
      throw error;
    } finally {
      setBusy((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  };

  return { overrides, busy, run };
};

const dishStock = (dish) => dish.stock;
const optionStock = (option) => option.stock;

const Chip = ({ selected, onClick, children }) => (
  <button
    type="button"
    aria-pressed={selected}
    onClick={onClick}
    className={`inline-flex h-9 items-center rounded-full px-3.5 text-sm font-bold whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-tomato focus-visible:ring-offset-2 ${
      selected ? "bg-ink text-cream-light" : "border border-ink/15 bg-cream-light hover:bg-white"
    }`}
  >
    {children}
  </button>
);

// Column headings, lined up with <DishRow>'s fixed widths.
const TableHead = () => (
  <div
    aria-hidden="true"
    className="flex h-11 items-center gap-3.5 px-4 text-[11px] font-bold tracking-[0.06em] text-muted uppercase"
  >
    <span className="w-12 shrink-0" />
    <span className="min-w-0 flex-1">Dish</span>
    <span className="w-[100px] shrink-0">Category</span>
    <span className="w-20 shrink-0">Price</span>
    <span className="w-[170px] shrink-0">Choices</span>
    <span className="w-[116px] shrink-0">Stock</span>
    <span className="size-8 shrink-0" />
  </div>
);

const LoadingRows = () => (
  <div role="status" aria-label="Loading the menu" className="flex flex-col">
    {Array.from({ length: 6 }, (_, index) => (
      <div key={index} className="flex h-[72px] items-center gap-3.5 border-b border-sand bg-cream-light px-4">
        <span className="size-12 shrink-0 animate-pulse rounded-xl bg-sand" />
        <span className="h-3.5 w-48 animate-pulse rounded-full bg-sand" />
      </div>
    ))}
  </div>
);

// "Proteins & extras": one switch per choice, for every dish that has it.
const OptionsCard = ({ options, overrides, busy, onToggle }) => {
  const group = (label, list) =>
    list.length > 0 && (
      <div className="flex flex-col">
        <h3 className="pt-1 text-[11px] font-bold tracking-[0.06em] text-muted uppercase">{label}</h3>
        <ul className="flex flex-col">
          {list.map((option) => {
            const stock = overrides[option.id] ?? option.stock;
            const inStock = stock !== "sold-out";
            return (
              <li key={option.id} className="flex min-h-11 items-center gap-3 py-1.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold">{option.name}</p>
                  {!inStock && (
                    <p className="text-xs text-tomato">
                      Sold out · hidden as a choice in {option.dishCount}{" "}
                      {option.dishCount === 1 ? "dish" : "dishes"}
                    </p>
                  )}
                </div>
                <Switch
                  checked={inStock}
                  disabled={busy.has(option.id)}
                  label={`${option.name} in stock`}
                  onChange={(next) => onToggle(option, next ? "in-stock" : "sold-out")}
                />
              </li>
            );
          })}
        </ul>
      </div>
    );

  return (
    <section aria-labelledby="options-title" className="flex flex-col gap-2 rounded-[20px] bg-cream-light p-4">
      <div>
        <h2 id="options-title" className="font-display text-xl font-extrabold">
          Proteins &amp; extras
        </h2>
        <p className="text-[13px] text-muted">
          Turn one off and dishes stay on with the other choices.
        </p>
      </div>
      {group("Proteins", options.proteins)}
      {group("Extras", options.extras)}
      {!options.proteins.length && !options.extras.length && (
        <p className="text-sm text-muted">No dish has proteins or extras yet.</p>
      )}
    </section>
  );
};

const TimedMenusCard = () => (
  <section className="flex flex-col gap-1.5 rounded-[20px] bg-sand/60 p-4 text-muted">
    <div className="flex items-center gap-2">
      <img src={clockIcon} alt="" width="16" height="16" className="opacity-70" />
      <h2 className="flex-1 font-display text-lg font-extrabold">Timed menus</h2>
      <span className="rounded-full bg-cream-light px-2 py-0.5 text-[11px] font-bold">Coming later</span>
    </div>
    <p className="text-[13px]">Breakfast and late-night menus that switch on by time.</p>
  </section>
);

const MenuPage = ({ session }) => {
  const menu = useRequest(fetchMenu);
  const dishes = menu.data;
  const canEdit = canEditMenu(session.role);
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  // null: closed · { dish: null }: adding · { dish }: editing
  const [editing, setEditing] = useState(null);
  const [toast, setToast] = useState(null);
  const clearToast = useCallback(() => setToast(null), []);
  const say = (message, tone = "success") => setToast({ id: Date.now(), message, tone });

  const options = useMemo(() => menuOptions(dishes ?? []), [dishes]);
  const optionList = useMemo(() => [...options.proteins, ...options.extras], [options]);
  const dishStockState = useOptimisticStock(dishes, dishStock);
  const optionStockState = useOptimisticStock(optionList, optionStock);

  const counts = useMemo(() => categoryCounts(dishes ?? [], MENU_CATEGORIES), [dishes]);
  const shown = useMemo(
    () =>
      filterDishes(dishes ?? [], { category, query }).map((dish) => {
        const stock = dishStockState.overrides[dish.id];
        return stock ? { ...dish, stock } : dish;
      }),
    [dishes, category, query, dishStockState.overrides],
  );

  const changeDishStock = async (dish, inStock) => {
    const stock = inStock ? "in-stock" : "sold-out";
    try {
      await dishStockState.run(dish.id, stock, () => setDishStock(dish.id, stock));
    } catch (error) {
      say(changeFailed(error, dish.name), "error");
    }
  };

  const changeOptionStock = async (option, stock) => {
    try {
      const count = await optionStockState.run(option.id, stock, () => setOptionStock(option.id, stock));
      say(
        stock === "sold-out"
          ? `${option.name} is sold out in ${count} ${count === 1 ? "dish" : "dishes"}`
          : `${option.name} is back in ${count} ${count === 1 ? "dish" : "dishes"}`,
      );
    } catch (error) {
      say(changeFailed(error, option.name), "error");
    }
  };

  let body;
  if (menu.status === "loading") {
    body = <LoadingRows />;
  } else if (menu.status === "offline" || menu.status === "error") {
    body = (
      <div className="grid place-items-center bg-cream-light px-4 py-12">
        <EmptyState
          title={menu.status === "offline" ? "You're offline" : "Couldn't load the menu"}
          action={
            <button type="button" onClick={menu.reload} className={buttonStyles.ink}>
              Try again
            </button>
          }
        >
          {menu.status === "offline"
            ? "Check the internet connection, then try again."
            : "Something went wrong on our side. Try again in a moment."}
        </EmptyState>
      </div>
    );
  } else if (!shown.length) {
    body = (
      <div className="grid place-items-center bg-cream-light px-4 py-12">
        <EmptyState
          icon={searchIcon}
          title={query.trim() ? `No dishes match “${query.trim()}”` : "No dishes here yet"}
          action={
            query.trim() || category !== "all" ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setCategory("all");
                }}
                className={buttonStyles.ghost}
              >
                Show all dishes
              </button>
            ) : null
          }
        >
          {query.trim()
            ? "Check the spelling, or search by category."
            : canEdit
              ? "Add the first dish in this category with + Add dish."
              : "Nothing in this category yet."}
        </EmptyState>
      </div>
    );
  } else {
    body = (
      <ul aria-label="Dishes">
        {shown.map((dish) => (
          <li key={dish.id}>
            <DishRow
              dish={dish}
              busy={dishStockState.busy.has(dish.id)}
              onStockChange={canEdit ? (inStock) => changeDishStock(dish, inStock) : undefined}
              onMore={canEdit ? () => setEditing({ dish }) : undefined}
              moreLabel={`Edit ${dish.name}`}
            />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Menu and stock"
        subtitle={dishes ? menuSummary(dishes) : "Loading…"}
        search={{ placeholder: "Search dishes", value: query, onChange: setQuery }}
        actions={
          canEdit ? (
            <button
              type="button"
              onClick={() => setEditing({ dish: null })}
              disabled={!dishes}
              className={`${buttonStyles.red} py-3`}
            >
              + Add dish
            </button>
          ) : null
        }
      />

      <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
        <Chip selected={category === "all"} onClick={() => setCategory("all")}>
          All {dishes ? counts.all : ""}
        </Chip>
        {MENU_CATEGORIES.map((name) => (
          <Chip key={name} selected={category === name} onClick={() => setCategory(name)}>
            {name} {dishes ? counts[name] : ""}
          </Chip>
        ))}
      </div>

      <div className="grid items-start gap-6 min-[1400px]:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 overflow-hidden rounded-[20px] bg-cream-light">
          <TableHead />
          {body}
        </div>

        <div className="grid items-start gap-4 md:max-[1399px]:grid-cols-2">
          {/* The live menu has no proteins or extras yet: the card shows
              only once some dish has them. */}
          {dishes && optionList.length === 0 ? null : dishes ? (
            <OptionsCard
              options={options}
              overrides={optionStockState.overrides}
              busy={optionStockState.busy}
              onToggle={changeOptionStock}
            />
          ) : (
            <div className="h-40 animate-pulse rounded-[20px] bg-cream-light" />
          )}
          <TimedMenusCard />
        </div>
      </div>

      {editing && (
        <DishPanel
          key={editing.dish?.id ?? "new"}
          dish={editing.dish}
          known={options}
          onClose={() => setEditing(null)}
          onDone={(message) => {
            setEditing(null);
            say(message);
          }}
          onStockChanged={(message) => say(message)}
        />
      )}

      <Toast toast={toast} onDone={clearToast} />
    </div>
  );
};

export default MenuPage;
