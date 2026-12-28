import React, { useId, useState } from "react";
import { buttonStyles } from "../../components/buttonStyles";
import useRequest from "../../hooks/useRequest";
import { ValidationError, fetchStoreSettings, saveStoreSettings } from "../../lib/api";
import { customPlateDish } from "../../lib/customPlate";
import { directPhotoLink, driveFileId } from "../../lib/photoLink";
import { OfflineError } from "../../lib/request";

// "Build your own plate": the photo customers see on it, on the site and at
// the till. Admins only. It isn't a dish, so its photo is a store setting;
// with none set, it borrows its first dish's. Like dish photos, it's an
// https link (Google Drive share links work).

const isDrivePhoto = (link) =>
  Boolean(driveFileId(link)) || link.startsWith("https://lh3.googleusercontent.com/d/");

const PhotoForm = ({ saved, dishPhoto, say }) => {
  const id = useId();
  const [link, setLink] = useState(saved ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  // The photo that failed to load, so the card can say why.
  const [broken, setBroken] = useState(null);

  const typed = link.trim();
  const wanted = directPhotoLink(typed);
  const valid = !typed || /^https:\/\/\S+$/.test(wanted);
  const preview = typed && valid ? wanted : dishPhoto;
  const message =
    error ??
    (typed && broken === wanted
      ? isDrivePhoto(typed)
        ? 'Couldn\'t load that photo. In Google Drive, set Share → General access to "Anyone with the link".'
        : "Couldn't load a photo from that link. Use a link to the image itself."
      : null);

  const save = async (next) => {
    setBusy(true);
    setError(null);
    try {
      await saveStoreSettings({ customPlateImage: next });
      say(next ? "Build your own plate has a new photo" : "Build your own plate uses its first dish's photo");
    } catch (failure) {
      if (failure instanceof ValidationError) setError(failure.message);
      else {
        say(
          failure instanceof OfflineError
            ? "Couldn't save the photo. Check your connection and try again."
            : "Couldn't save the photo. Try again.",
          "error",
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const submit = (event) => {
    event.preventDefault();
    if (!valid) {
      setError("Use a link that starts with https://.");
      return;
    }
    save(wanted || null);
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <div className="flex gap-3">
        <span className="grid size-[84px] shrink-0 place-items-center overflow-hidden rounded-2xl bg-sand">
          {preview && broken !== preview ? (
            <img
              src={preview}
              alt="Build your own plate, as customers see it"
              referrerPolicy="no-referrer"
              onError={() => setBroken(preview)}
              className="size-full object-cover"
            />
          ) : (
            <span className="px-2 text-center text-xs text-muted">No photo</span>
          )}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <label htmlFor={id} className="text-sm font-bold">
            Photo link
          </label>
          <input
            id={id}
            type="url"
            inputMode="url"
            placeholder="https://…"
            value={link}
            onChange={(event) => {
              setLink(event.target.value);
              setError(null);
            }}
            aria-invalid={Boolean(message)}
            aria-describedby={`${id}-hint`}
            className={`h-11 w-full rounded-xl border-[1.5px] bg-cream-light px-3 text-sm outline-none focus:border-ink focus-visible:ring-2 focus-visible:ring-tomato/40 ${
              message ? "border-tomato" : "border-ink"
            }`}
          />
        </div>
      </div>
      <p
        id={`${id}-hint`}
        role={message ? "alert" : undefined}
        className={`text-xs ${message ? "font-semibold text-tomato" : "text-muted"}`}
      >
        {message ??
          (saved
            ? "Paste a new link to change it. Google Drive share links work."
            : "Using the first dish's photo. Paste a link to use your own; Google Drive share links work.")}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={busy || (wanted || null) === (saved ?? null)}
          aria-busy={busy}
          className={`${buttonStyles.ink} px-4 py-2.5 text-sm`}
        >
          {busy ? "Saving…" : "Save photo"}
        </button>
        {saved && (
          <button
            type="button"
            onClick={() => save(null)}
            disabled={busy}
            className="rounded-full px-3 py-2 text-sm font-semibold text-muted outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-tomato disabled:opacity-50"
          >
            Remove photo
          </button>
        )}
      </div>
    </form>
  );
};

const CustomPlateCard = ({ dishes, say }) => {
  const settings = useRequest(fetchStoreSettings);
  const plate = customPlateDish(dishes);
  const saved = settings.data?.customPlateImage;
  // Nothing to show with no custom plate on the menu, or from an API that
  // can't keep its photo yet.
  if (!plate || saved === undefined) return null;

  return (
    <section aria-labelledby="custom-plate-title" className="flex flex-col gap-3 rounded-[20px] bg-cream-light p-4">
      <div>
        <h2 id="custom-plate-title" className="font-display text-xl font-extrabold">
          Build your own plate
        </h2>
        <p className="text-[13px] text-muted">The photo customers see on it, online and at the counter.</p>
      </div>
      <PhotoForm key={saved ?? "none"} saved={saved} dishPhoto={plate.image} say={say} />
    </section>
  );
};

export default CustomPlateCard;
