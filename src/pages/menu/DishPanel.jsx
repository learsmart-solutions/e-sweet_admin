import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import SidePanel from "../../components/ui/SidePanel";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import Toast from "../../components/ui/Toast";
import { buttonStyles } from "../../components/buttonStyles";
import {
  MAX_CATEGORY_NAME,
  MENU_CATEGORIES,
  PLATE_CATEGORIES,
  ValidationError,
  createCategory,
  isPlateCategory,
  saveDish,
  setDishOptionGroups,
  setDishStock,
} from "../../lib/api";
import { ApiError, OfflineError } from "../../lib/request";
import { directPhotoLink, driveFileId } from "../../lib/photoLink";

import eyeOffIcon from "../../assets/icons/eye-off.svg";
import {
  FIELD_ORDER,
  MAX_DESCRIPTION,
  categoryNeedsPack,
  MAX_NAME,
  MAX_PHOTO_BYTES,
  dishFromForm,
  emptyForm,
  formFromDish,
  groupRuleText,
  groupsChanged,
  isDirty,
  parsePrice,
  priceText,
  validateDish,
} from "./menuRules";

// Photos are https links for now: the API takes no uploads yet.
const PHOTO_UPLOADS_LIVE = false;

// The Category list's last choice, which shows a box to name a new one.
const NEW_CATEGORY = "__new__";

// The category already on the menu with this name (any case), or undefined.
const existingCategory = (name) =>
  MENU_CATEGORIES.find((category) => category.toLowerCase() === name.trim().toLowerCase());

// What's wrong with a typed category name, or null.
const newCategoryError = (name) => {
  const trimmed = name.trim();
  if (!trimmed) return "Name the new category.";
  if (trimmed.length > MAX_CATEGORY_NAME) return `Keep it under ${MAX_CATEGORY_NAME} characters.`;
  if (!/[a-z0-9]/i.test(trimmed)) return "Use letters or numbers in the name.";
  return null;
};

// Figma "Edit dish panel" (450:12806), "Add dish panel" (450:12971) and
// "Couldn't save" (459:15716). Opened from Menu and stock for Admins.
//
// dish: the dish to edit, or null to add one. groups: the sides and
// proteins groups (fetchOptionGroups, archived ones left out), which a
// Rice & Pasta or Swallow & Soup dish can offer. onDone(message) closes the
// panel after a save; onStockChanged(message) reports hiding or showing the
// dish.

const inputClass = (invalid) =>
  `w-full rounded-xl border-[1.5px] bg-cream-light px-3.5 text-[15px] outline-none focus:border-ink focus-visible:ring-2 focus-visible:ring-tomato/40 ${
    invalid ? "border-tomato" : "border-ink"
  }`;

const FieldError = ({ id, children }) =>
  children ? (
    <p id={id} className="text-xs font-semibold text-tomato">
      {children}
    </p>
  ) : null;

const UploadIcon = () => (
  <svg viewBox="0 0 20 20" width="20" height="20" fill="none" aria-hidden="true">
    <path
      d="M10 13.5V3.5m0 0L6 7.5m4-4 4 4M3.5 16.5h13"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const InfoIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.3" />
    <path d="M8 7.2v3.6M8 5.2v.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

// The square photo on the left. A picked file shows straight away; the real
// API will upload it when the dish is saved.
const PhotoPicker = ({ image, name, onPick, onBroken, error, errorId }) => {
  const inputRef = useRef(null);
  return (
    <div className="flex w-[104px] shrink-0 flex-col gap-1.5">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        aria-describedby={error ? errorId : undefined}
        className={`group relative grid size-[104px] place-items-center overflow-hidden rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-tomato focus-visible:ring-offset-2 ${
          image ? "bg-sand" : "border-[1.5px] border-dashed border-ink/40 bg-cream hover:border-ink"
        }`}
      >
        {image ? (
          <>
            <img
              src={image}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => onBroken(image)}
              className="size-full object-cover"
            />
            <span className="absolute inset-x-0 bottom-0 bg-ink/70 py-1 text-[11px] font-bold text-cream-light opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
              Change photo
            </span>
            <span className="sr-only">Change photo of {name || "the dish"}</span>
          </>
        ) : (
          <span className="flex flex-col items-center gap-1 text-xs font-bold">
            <UploadIcon />
            Upload photo
          </span>
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onPick(file);
        }}
      />
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
};

const saveErrorMessage = (error) =>
  error instanceof OfflineError
    ? "Couldn't save. Check your connection and try again."
    : error instanceof ApiError && error.status < 500
      ? `Couldn't save. ${error.message}`
      : "Couldn't save. Try again.";

// "Sides & proteins": which groups this dish offers. Customers see them
// when they add the dish; the groups themselves are kept on the Menu page.
const SidesSection = ({ groups, selected, onChange, plate }) => {
  const toggle = (id) =>
    onChange(selected.includes(id) ? selected.filter((entry) => entry !== id) : [...selected, id]);
  return (
    <fieldset className="flex flex-col gap-2 rounded-2xl bg-cream p-3.5">
      <legend className="sr-only">Sides and proteins</legend>
      <div aria-hidden="true" className="flex items-center justify-between gap-2">
        <span className="font-display text-lg font-extrabold">Sides &amp; proteins</span>
      </div>
      {!plate && (
        <p className="text-xs text-muted">
          Only {PLATE_CATEGORIES.join(" and ")} dishes usually offer these. Untick them to take them
          off this dish.
        </p>
      )}
      {groups.length === 0 ? (
        <p className="text-xs text-muted">
          Set up Protein and Sides in the Sides &amp; proteins card on Menu and stock first, then
          choose them here.
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {groups.map((group) => {
            const live = group.options.filter((option) => option.stock !== "hidden");
            const checked = selected.includes(group.id);
            const empty = group.min > 0 && !live.some((option) => option.stock === "in-stock");
            return (
              <li key={group.id}>
                <label
                  className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 ${
                    checked ? "border-2 border-tomato bg-cream-light" : "border-sand bg-cream-light hover:border-ink/40"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(group.id)}
                    className="mt-0.5 size-[18px] shrink-0 accent-tomato"
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-x-2">
                      <span className="text-[15px] font-semibold">{group.label}</span>
                      <span className="text-xs text-muted">{groupRuleText(group)}</span>
                    </span>
                    <span className="truncate text-xs text-muted">
                      {live.length ? live.map((option) => option.name).join(", ") : "No choices yet"}
                    </span>
                    {checked && empty && (
                      <span className="text-xs font-semibold text-tomato">
                        Nothing in {group.label} is on sale, so customers can&apos;t order this dish
                        until one is.
                      </span>
                    )}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
      <p className="flex items-center gap-2 text-xs text-muted">
        <InfoIcon />
        Customers see these when they tap Add sides on the dish. Prices are added to the dish&apos;s.
      </p>
    </fieldset>
  );
};

const DishPanel = ({ dish, dishes = [], groups = [], onClose, onDone, onStockChanged }) => {
  const adding = !dish;
  const [original, setOriginal] = useState(() => (dish ? formFromDish(dish) : emptyForm()));
  const [form, setForm] = useState(original);
  const [errors, setErrors] = useState({});
  const [photoError, setPhotoError] = useState(null);
  // The photo link that failed to load, so the field can say why.
  const [brokenPhoto, setBrokenPhoto] = useState(null);
  const [saving, setSaving] = useState(false);
  const [hiding, setHiding] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [toast, setToast] = useState(null);
  const clearToast = useCallback(() => setToast(null), []);
  // A new dish offers every group once it's put in a plate category, until
  // the boxes are ticked by hand.
  const [groupsTouched, setGroupsTouched] = useState(false);
  // null while a category is picked from the list; the typed name while
  // adding a new one. A menu with no categories yet (a new database) starts
  // there, since the list is empty.
  const [newCategory, setNewCategory] = useState(() => (MENU_CATEGORIES.length ? null : ""));
  const uid = useId();
  const idFor = (field) => `${uid}-${field}`;
  // Photos picked here and not saved are let go when the panel closes.
  const pickedUrls = useRef([]);

  useEffect(
    () => () => {
      pickedUrls.current.forEach((url) => URL.revokeObjectURL(url));
    },
    [],
  );

  const update = (field, value) => {
    setForm((current) => {
      const next = { ...current, [field]: value };
      if (field === "category" && adding && !groupsTouched) {
        next.groupIds = isPlateCategory(value) ? groups.map((group) => group.id) : [];
      }
      return next;
    });
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  // A new dish offers every group once it's in a plate category, so a typed
  // category counts as soon as it reads like one.
  const typeNewCategory = (value) => {
    setNewCategory(value);
    if (adding && !groupsTouched) {
      setForm((current) => ({
        ...current,
        groupIds: isPlateCategory(value) ? groups.map((group) => group.id) : [],
      }));
    }
    if (errors.category) setErrors((current) => ({ ...current, category: undefined }));
  };

  const pickCategory = (value) => {
    if (value === NEW_CATEGORY) {
      typeNewCategory("");
      window.requestAnimationFrame(() => document.getElementById(idFor("category"))?.focus());
      return;
    }
    setNewCategory(null);
    update("category", value);
  };

  const requestClose = () => {
    if (saving) return;
    if (isDirty(form, original) || newCategory?.trim()) setConfirmDiscard(true);
    else onClose();
  };

  const pickPhoto = (file) => {
    // The API takes a link to the photo, not the file itself (yet).
    if (!PHOTO_UPLOADS_LIVE) {
      setPhotoError("Photo uploads aren't ready yet. Paste a link to the photo below.");
      return;
    }
    if (!file.type.startsWith("image/")) {
      setPhotoError("Choose a photo (JPG, PNG or WebP).");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError("That photo is over 5 MB. Choose a smaller one.");
      return;
    }
    const url = URL.createObjectURL(file);
    pickedUrls.current.push(url);
    setPhotoError(null);
    update("image", url);
  };

  const focusFirstError = (found) => {
    const field = FIELD_ORDER.find((name) => found[name]);
    if (!field) return;
    window.requestAnimationFrame(() => document.getElementById(idFor(field))?.focus());
  };

  const save = async (event) => {
    event.preventDefault();
    const typed = newCategory !== null;
    const found = validateDish(typed ? { ...form, category: newCategory.trim() } : form);
    if (typed) {
      const problem = newCategoryError(newCategory);
      if (problem) found.category = problem;
      else delete found.category;
    }
    setErrors(found);
    if (Object.keys(found).length) {
      focusFirstError(found);
      return;
    }
    setSaving(true);
    const changeGroups = groupsChanged(form, original);
    let saved = null;
    try {
      // A typed category first (unless the menu already has it), then the
      // dish, then (for a new dish, once it has an id) its groups.
      let category = form.category;
      if (typed) {
        category = existingCategory(newCategory) ?? (await createCategory(newCategory));
        // Made: it's in the list now, so a retry doesn't make it twice.
        setNewCategory(null);
        setForm((current) => ({ ...current, category }));
      }
      // A new dish, or one moved to another category, takes that
      // category's take-away pack setting. Otherwise it keeps its own.
      const pack =
        adding || category !== original.category
          ? { needsPack: categoryNeedsPack(dishes, category, form.id) }
          : {};
      saved = await saveDish({ ...dishFromForm({ ...form, category }), ...pack }, { quiet: changeGroups });
      // The saved photo stays in use; only let go of the ones not chosen.
      pickedUrls.current = pickedUrls.current.filter((url) => url !== saved.image);
      if (changeGroups) await setDishOptionGroups(saved.id, form.groupIds);
      onDone(adding ? `${saved.name} added to the menu` : `${saved.name} saved`);
    } catch (error) {
      if (saved) {
        // The dish saved but its groups didn't: stay open on the saved
        // dish, so Save tries the groups again.
        const savedForm = { ...form, id: saved.id, groupIds: original.groupIds };
        setOriginal(savedForm);
        setForm((current) => ({ ...current, id: saved.id }));
        setToast({
          id: Date.now(),
          message:
            error instanceof OfflineError
              ? `${saved.name} saved, but not its sides and proteins. Check your connection and save again.`
              : `${saved.name} saved, but not its sides and proteins. ${error instanceof ApiError && error.status < 500 ? error.message : "Save again."}`,
          tone: "error",
        });
        setSaving(false);
        return;
      }
      if (error instanceof ValidationError) {
        const next = { [error.field]: error.message };
        setErrors(next);
        focusFirstError(next);
      } else {
        setToast({ id: Date.now(), message: saveErrorMessage(error), tone: "error" });
      }
      setSaving(false);
    }
  };

  const toggleHidden = async () => {
    const next = form.stock === "hidden" ? "in-stock" : "hidden";
    setHiding(true);
    try {
      await setDishStock(form.id, next);
      setForm((current) => ({ ...current, stock: next }));
      setOriginal((current) => ({ ...current, stock: next }));
      onStockChanged(
        next === "hidden" ? `${original.name} is off the menu` : `${original.name} is back on the menu`,
      );
    } catch (error) {
      setToast({
        id: Date.now(),
        message:
          error instanceof OfflineError
            ? "Couldn't change it. Check your connection and try again."
            : "Couldn't change it. Try again.",
        tone: "error",
      });
    } finally {
      setHiding(false);
    }
  };

  const hidden = form.stock === "hidden";
  const preview = /^(https|blob):/.test(form.image ?? "") ? directPhotoLink(form.image) : null;
  const photoBroken = Boolean(preview) && brokenPhoto === preview;
  const photoHint = photoBroken
    ? driveFileId(form.image ?? "") || preview.startsWith("https://lh3.googleusercontent.com/d/")
      ? 'Couldn\'t load that photo. In Google Drive, set Share → General access to "Anyone with the link".'
      : "Couldn't load a photo from that link. Use a link to the image itself (right-click the photo → Copy image address)."
    : null;
  const describe = (field) => (errors[field] ? `${idFor(field)}-error` : undefined);

  return (
    <>
      <SidePanel
        open
        onClose={requestClose}
        title={adding ? "Add dish" : "Edit dish"}
        badges={
          hidden ? (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-sand px-2 py-0.5 text-[11px] font-bold text-muted">
              <img src={eyeOffIcon} alt="" width="12" height="12" />
              Hidden
            </span>
          ) : null
        }
        width={520}
        footer={
          <div className="flex items-center gap-2.5">
            {!adding && (
              <button
                type="button"
                onClick={toggleHidden}
                disabled={hiding || saving}
                className="mr-auto flex items-center gap-1.5 rounded-full px-2 py-2 text-sm font-semibold text-muted outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-tomato disabled:opacity-50"
              >
                <img src={eyeOffIcon} alt="" width="16" height="16" />
                {hiding ? "Working…" : hidden ? "Put back on menu" : "Hide dish"}
              </button>
            )}
            <button
              type="button"
              onClick={requestClose}
              disabled={saving}
              className={`${buttonStyles.ghost} ${adding ? "ml-auto" : ""} px-6 py-3.5`}
            >
              Cancel
            </button>
            <button
              type="submit"
              form={idFor("form")}
              disabled={saving || hiding}
              aria-busy={saving}
              className={`${buttonStyles.red} px-6 py-3.5`}
            >
              {saving ? "Saving…" : adding ? "Add dish" : "Save changes"}
            </button>
          </div>
        }
      >
        <form id={idFor("form")} noValidate onSubmit={save} className="flex flex-col gap-4">
          <div className="flex gap-3.5">
            <PhotoPicker
              image={preview}
              name={form.name}
              onPick={pickPhoto}
              onBroken={setBrokenPhoto}
              error={photoError}
              errorId={idFor("photo-error")}
            />
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor={idFor("name")} className="text-sm font-bold">
                  Dish name
                </label>
                <input
                  id={idFor("name")}
                  value={form.name}
                  maxLength={MAX_NAME + 20}
                  onChange={(event) => update("name", event.target.value)}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={describe("name") ?? (adding ? idFor("name-hint") : undefined)}
                  className={`${inputClass(Boolean(errors.name))} h-12`}
                />
                <FieldError id={`${idFor("name")}-error`}>{errors.name}</FieldError>
                {adding && !errors.name && (
                  <p id={idFor("name-hint")} className="text-xs text-muted">
                    e.g. Ofada &amp; ayamase
                  </p>
                )}
              </div>
              <div className="flex gap-2.5">
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <label
                    htmlFor={newCategory === null ? idFor("category") : idFor("category-list")}
                    className="text-sm font-bold"
                  >
                    Category
                  </label>
                  <select
                    id={newCategory === null ? idFor("category") : idFor("category-list")}
                    value={newCategory === null ? form.category : NEW_CATEGORY}
                    onChange={(event) => pickCategory(event.target.value)}
                    aria-invalid={newCategory === null && Boolean(errors.category)}
                    aria-describedby={newCategory === null ? describe("category") : undefined}
                    className={`${inputClass(newCategory === null && Boolean(errors.category))} h-12 ${
                      form.category || newCategory !== null ? "" : "text-muted"
                    }`}
                  >
                    <option value="" disabled>
                      Choose…
                    </option>
                    {MENU_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                    <option value={NEW_CATEGORY}>+ New category…</option>
                  </select>
                  {newCategory !== null && (
                    <>
                      <label htmlFor={idFor("category")} className="sr-only">
                        New category name
                      </label>
                      <input
                        id={idFor("category")}
                        value={newCategory}
                        maxLength={MAX_CATEGORY_NAME + 20}
                        placeholder="New category, e.g. Rice & Pasta"
                        onChange={(event) => typeNewCategory(event.target.value)}
                        aria-invalid={Boolean(errors.category)}
                        aria-describedby={describe("category") ?? idFor("category-hint")}
                        className={`${inputClass(Boolean(errors.category))} h-12`}
                      />
                      {!errors.category && (
                        <p id={idFor("category-hint")} className="text-xs text-muted">
                          {MENU_CATEGORIES.length
                            ? "It's added to the menu when you save this dish."
                            : "Your menu has no categories yet. This one is added when you save the dish."}
                        </p>
                      )}
                    </>
                  )}
                  <FieldError id={`${idFor("category")}-error`}>{errors.category}</FieldError>
                </div>
                <div className="flex w-[150px] shrink-0 flex-col gap-1.5">
                  <label htmlFor={idFor("price")} className="text-sm font-bold">
                    Price (₦)
                  </label>
                  <input
                    id={idFor("price")}
                    inputMode="numeric"
                    value={form.price}
                    onChange={(event) => update("price", event.target.value)}
                    onBlur={() => {
                      const value = parsePrice(form.price);
                      if (!Number.isNaN(value)) update("price", priceText(value));
                    }}
                    aria-invalid={Boolean(errors.price)}
                    aria-describedby={describe("price")}
                    className={`${inputClass(Boolean(errors.price))} h-12`}
                  />
                  <FieldError id={`${idFor("price")}-error`}>{errors.price}</FieldError>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={idFor("description")} className="text-sm font-bold">
              Description
            </label>
            <textarea
              id={idFor("description")}
              rows={2}
              value={form.description}
              placeholder="What makes it good, in one line"
              onChange={(event) => update("description", event.target.value)}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={describe("description") ?? idFor("description-count")}
              className={`${inputClass(Boolean(errors.description))} resize-none py-3`}
            />
            <div className="flex justify-between gap-2">
              <FieldError id={`${idFor("description")}-error`}>{errors.description}</FieldError>
              <p id={idFor("description-count")} className="ml-auto text-xs text-muted">
                {form.description.trim().length}/{MAX_DESCRIPTION}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={idFor("image")} className="text-sm font-bold">
              Photo link
            </label>
            <input
              id={idFor("image")}
              type="url"
              inputMode="url"
              placeholder="https://…"
              value={form.image?.startsWith("blob:") ? "" : (form.image ?? "")}
              onChange={(event) => {
                setPhotoError(null);
                update("image", event.target.value.trim() || null);
              }}
              onBlur={() => {
                // Show the link that will be saved: a Drive share link
                // becomes a link to the image itself.
                if (form.image && !form.image.startsWith("blob:")) {
                  update("image", directPhotoLink(form.image));
                }
              }}
              aria-invalid={Boolean(errors.image)}
              aria-describedby={
                describe("image") ?? (photoHint ? idFor("image-broken") : idFor("image-hint"))
              }
              className={`${inputClass(Boolean(errors.image))} h-12`}
            />
            <FieldError id={`${idFor("image")}-error`}>{errors.image}</FieldError>
            {!errors.image && photoHint && (
              <p id={idFor("image-broken")} role="status" className="text-xs font-semibold text-tomato">
                {photoHint}
              </p>
            )}
            {!errors.image && !photoHint && (
              <p id={idFor("image-hint")} className="text-xs text-muted">
                An https link to the photo, or a Google Drive share link. Leave it empty for no
                photo.
              </p>
            )}
          </div>

          {(isPlateCategory(form.category) || form.groupIds.length > 0) && (
            <SidesSection
              groups={groups}
              selected={form.groupIds}
              plate={isPlateCategory(form.category)}
              onChange={(next) => {
                setGroupsTouched(true);
                update("groupIds", next);
              }}
            />
          )}
        </form>
      </SidePanel>

      <ConfirmDialog
        open={confirmDiscard}
        title="Discard your changes?"
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onConfirm={() => {
          setConfirmDiscard(false);
          onClose();
        }}
        onCancel={() => setConfirmDiscard(false)}
      >
        {adding ? "This dish won't be added." : `Your changes to ${original.name} won't be saved.`}
      </ConfirmDialog>

      <Toast toast={toast} onDone={clearToast} />
    </>
  );
};

export default DishPanel;
