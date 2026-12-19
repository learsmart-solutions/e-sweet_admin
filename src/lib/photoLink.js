// Share links from Google Drive open Drive's viewer page, not the photo, so
// an <img> can't show them. This turns them into a link to the image itself.
// The file still has to be shared as "Anyone with the link".
//
// Handles:
//   https://drive.google.com/file/d/ID/view?usp=sharing
//   https://drive.google.com/open?id=ID
//   https://drive.google.com/uc?id=ID&export=view
//   https://drive.google.com/thumbnail?id=ID
//   https://docs.google.com/uc?id=ID
// Anything else comes back unchanged.

const DRIVE_HOSTS = new Set(["drive.google.com", "docs.google.com"]);

export const driveFileId = (link) => {
  let url;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  if (!DRIVE_HOSTS.has(url.hostname)) return null;
  const fromPath = url.pathname.match(/\/file\/(?:u\/\d+\/)?d\/([\w-]{10,})/);
  const id = fromPath?.[1] ?? url.searchParams.get("id");
  return id && /^[\w-]{10,}$/.test(id) ? id : null;
};

export const directPhotoLink = (link) => {
  if (!link) return link;
  const id = driveFileId(link.trim());
  return id ? `https://lh3.googleusercontent.com/d/${id}` : link;
};
