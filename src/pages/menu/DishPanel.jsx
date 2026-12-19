import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import SidePanel from "../../components/ui/SidePanel";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import Toast from "../../components/ui/Toast";
import { buttonStyles } from "../../components/buttonStyles";
import { MENU_CATEGORIES, ValidationError, saveDish, setDishStock } from "../../lib/api";
import { ApiError, OfflineError } from "../../lib/request";
import { directPhotoLink, driveFileId } from "../../lib/photoLink";

// The live menu has no proteins or extras yet, and photos are https links
// (uploads come later). Flip this on when the API takes dish options.
const OPTIONS_LIVE = false;
import eyeOffIcon from "../../assets/icons/eye-off.svg";
import plusIcon from "../../assets/icons/plus.svg";
import closeIcon from "../../assets/icons/close.svg";
import {
  FIELD_ORDER,
  MAX_DESCRIPTION,
  MAX_NAME,
  MAX_PHOTO_BYTES,
  dishFromForm,
  emptyForm,
  formFromDish,
  isDirty,
  newOption,
  optionNameError,
  parsePrice,
  priceText,
  validateDish,
} from "./menuRules";

// Figma "Edit dish panel" (450:12806), "Add dish panel" (450:12971) and
// "Couldn't save" (459:15716). Opened from Menu and stock for Admins.
//
// dish: the dish to edit, or null to add one. known: every protein and
// extra on the menu (from menuOptions), so typing "Chicken" on a new dish
// reuses the existing one. onDone(message) closes the panel after a save;
// onStockChanged(message) reports hiding or showing the dish.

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

// "Protein" and "Extras" boxes: the choices on this dish, each with its
// price, a remove button, and a row to add one.
const OptionsBox = ({ title, badge, addLabel, options, known, errors, idFor, onChange }) => {
  const [adding, setAdding] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftPrice, setDraftPrice] = useState("");
  const [draftError, setDraftError] = useState(null);
  const listId = useId();
  const nameRef = useRef(null);
  const addButtonRef = useRef(null);
  const singular = title === "Protein" ? "protein" : "extra";

  useEffect(() => {
    if (adding) nameRef.current?.focus();
  }, [adding]);

  const closeAdd = () => {
    setAdding(false);
    setDraftName("");
    setDraftPrice("");
    setDraftError(null);
    window.requestAnimationFrame(() => addButtonRef.current?.focus());
  };

  const add = () => {
    const nameProblem = optionNameError(draftName, options);
    const price = draftPrice.trim() ? parsePrice(draftPrice) : 0;
    if (nameProblem) return setDraftError(nameProblem);
    if (Number.isNaN(price)) return setDraftError("Use numbers only for the price, like 500.");
    onChange([...options, newOption(draftName, priceText(price), known)]);
    closeAdd();
    return undefined;
  };

  const onDraftKey = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      add();
    } else if (event.key === "Escape") {
      event.stopPropagation();
      closeAdd();
    }
  };

  return (
    <fieldset className="flex flex-col gap-2 rounded-2xl bg-cream p-3.5">
      <legend className="sr-only">
        {title}, {badge.text}
      </legend>
      <div aria-hidden="true" className="flex items-center justify-between gap-2">
        <span className="font-display text-lg font-extrabold">{title}</span>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
            badge.required ? "bg-tomato text-cream-light" : "bg-cream-light text-ink"
          }`}
        >
          {badge.text}
        </span>
      </div>

      {options.length === 0 && !adding && (
        <p className="text-xs text-muted">
          {title === "Protein"
            ? "Leave this empty if there's no protein to choose. Add some and the customer picks at least 1."
            : "Leave this empty if there are no extras."}
        </p>
      )}

      {options.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {options.map((option) => {
            const error = errors?.[option.key];
            const inputId = idFor(option.key);
            return (
              <li key={option.key} className="flex flex-col gap-1">
                <div className="flex min-h-[42px] items-center gap-2 rounded-xl bg-cream-light py-1 pr-1.5 pl-3">
                  <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{option.name}</span>
                  {option.stock === "sold-out" && (
                    <span className="shrink-0 text-xs font-bold text-tomato">Sold out</span>
                  )}
                  <label className="flex shrink-0 items-center gap-0.5 text-[13px] text-muted">
                    +₦
                    <span className="sr-only">Extra price for {option.name}</span>
                    <input
                      id={inputId}
                      inputMode="numeric"
                      value={option.price}
                      placeholder="0"
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? `${inputId}-error` : undefined}
                      onChange={(event) =>
                        onChange(
                          options.map((o) =>
                            o.key === option.key ? { ...o, price: event.target.value } : o,
                          ),
                        )
                      }
                      onBlur={() => {
                        const value = parsePrice(option.price || "0");
                        if (!Number.isNaN(value)) {
                          onChange(
                            options.map((o) =>
                              o.key === option.key ? { ...o, price: priceText(value) } : o,
                            ),
                          );
                        }
                      }}
                      className={`h-8 w-[72px] rounded-lg border bg-cream px-2 text-right text-[13px] text-ink outline-none focus:border-ink ${
                        error ? "border-tomato" : "border-transparent"
                      }`}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => onChange(options.filter((o) => o.key !== option.key))}
                    aria-label={`Remove ${option.name}`}
                    className="grid size-8 shrink-0 place-items-center rounded-full outline-none hover:bg-sand focus-visible:ring-2 focus-visible:ring-tomato"
                  >
                    <img src={closeIcon} alt="" width="14" height="14" />
                  </button>
                </div>
                <FieldError id={`${inputId}-error`}>{error}</FieldError>
              </li>
            );
          })}
        </ul>
      )}

      {adding ? (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <label className="min-w-0 flex-1">
              <span className="sr-only">New {singular} name</span>
              <input
                ref={nameRef}
                list={listId}
                value={draftName}
                maxLength={40}
                placeholder={title === "Protein" ? "e.g. Fish" : "e.g. Coleslaw"}
                aria-invalid={Boolean(draftError)}
                aria-describedby={draftError ? `${listId}-error` : undefined}
                onChange={(event) => {
                  setDraftName(event.target.value);
                  setDraftError(null);
                  const match = known.find(
                    (o) => o.name.toLowerCase() === event.target.value.trim().toLowerCase(),
                  );
                  if (match && !draftPrice) setDraftPrice(priceText(match.price));
                }}
                onKeyDown={onDraftKey}
                className={`${inputClass(Boolean(draftError))} h-10`}
              />
            </label>
            <datalist id={listId}>
              {known.map((option) => (
                <option key={option.id} value={option.name} />
              ))}
            </datalist>
            <label className="flex w-28 shrink-0 items-center gap-1 text-[13px] text-muted">
              <span className="whitespace-nowrap">+₦</span>
              <span className="sr-only">Extra price</span>
              <input
                inputMode="numeric"
                value={draftPrice}
                placeholder="0"
                aria-describedby={draftError ? `${listId}-error` : undefined}
                onChange={(event) => {
                  setDraftPrice(event.target.value);
                  setDraftError(null);
                }}
                onKeyDown={onDraftKey}
                className={`${inputClass(false)} h-10 min-w-0 text-right`}
              />
            </label>
          </div>
          <FieldError id={`${listId}-error`}>{draftError}</FieldError>
          <div className="flex gap-2">
            <button type="button" onClick={add} className={`${buttonStyles.ink} px-4 py-2 text-sm`}>
              Add {singular}
            </button>
            <button type="button" onClick={closeAdd} className="rounded-full px-4 py-2 text-sm font-bold outline-none hover:bg-sand focus-visible:ring-2 focus-visible:ring-tomato">
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          ref={addButtonRef}
          type="button"
          onClick={() => setAdding(true)}
          className="flex w-fit items-center gap-1.5 rounded-full px-1 py-1 text-sm font-bold text-tomato outline-none hover:underline focus-visible:ring-2 focus-visible:ring-tomato"
        >
          <img src={plusIcon} alt="" width="14" height="14" />
          {addLabel}
        </button>
      )}
    </fieldset>
  );
};

const saveErrorMessage = (error) =>
  error instanceof OfflineError
    ? "Couldn't save. Check your connection and try again."
    : error instanceof ApiError && error.status < 500
      ? `Couldn't save. ${error.message}`
      : "Couldn't save. Try again.";

const DishPanel = ({ dish, known, onClose, onDone, onStockChanged }) => {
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
    setForm((current) => ({ ...current, [field]: value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const requestClose = () => {
    if (saving) return;
    if (isDirty(form, original)) setConfirmDiscard(true);
    else onClose();
  };

  const pickPhoto = (file) => {
    // The API takes a link to the photo, not the file itself (yet).
    if (!OPTIONS_LIVE) {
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
    const id = field === "options" ? idFor(Object.keys(found.options)[0]) : idFor(field);
    window.requestAnimationFrame(() => document.getElementById(id)?.focus());
  };

  const save = async (event) => {
    event.preventDefault();
    const found = validateDish(form);
    setErrors(found);
    if (Object.keys(found).length) {
      focusFirstError(found);
      return;
    }
    setSaving(true);
    try {
      const saved = await saveDish(dishFromForm(form));
      // The saved photo stays in use; only let go of the ones not chosen.
      pickedUrls.current = pickedUrls.current.filter((url) => url !== saved.image);
      onDone(adding ? `${saved.name} added to the menu` : `${saved.name} saved`);
    } catch (error) {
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
                  <label htmlFor={idFor("category")} className="text-sm font-bold">
                    Category
                  </label>
                  <select
                    id={idFor("category")}
                    value={form.category}
                    onChange={(event) => update("category", event.target.value)}
                    aria-invalid={Boolean(errors.category)}
                    aria-describedby={describe("category")}
                    className={`${inputClass(Boolean(errors.category))} h-12 ${
                      form.category ? "" : "text-muted"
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
                  </select>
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

          {OPTIONS_LIVE && (
            <>
          <OptionsBox
            title="Protein"
            badge={{ text: "Optional · customer picks at least 1", required: false }}
            addLabel={form.proteins.length ? "Add protein" : "Add an option…"}
            options={form.proteins}
            known={known.proteins}
            errors={errors.options}
            idFor={idFor}
            onChange={(next) => update("proteins", next)}
          />
          <OptionsBox
            title="Extras"
            badge={{ text: "Optional · pick any", required: false }}
            addLabel={form.extras.length ? "Add extra" : "Add an extra…"}
            options={form.extras}
            known={known.extras}
            errors={errors.options}
            idFor={idFor}
            onChange={(next) => update("extras", next)}
          />

          <p className="flex items-center gap-2 rounded-xl bg-sky/40 px-3.5 py-2.5 text-[13px]">
            <InfoIcon />
            Matches the customer&apos;s Customise sheet: what you set here is what they see.
          </p>
            </>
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
