// Images pasted into Notes: each is saved as a file in the mod's data folder
// and the note gets its absolute path. Nothing here touches the host, so the
// tests run it under Node.

// An image no note mentions is deleted once it is this old.
export const IMAGE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

// Clipboard types Float Space saves, in order of preference.
const IMAGE_TYPES = [
  ["image/png", "png"],
  ["image/jpeg", "jpg"],
  ["image/webp", "webp"],
  ["image/gif", "gif"],
  ["image/bmp", "bmp"],
];

// paste-YYYYMMDD-HHMMSS-mmm-xxxx.ext, in local time. Only names of this form
// are ever deleted.
const NAME = /^paste-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})-(\d{3})-[0-9a-z]{4}\.(png|jpg|webp|gif|bmp)$/;

export function imagesDir(appHome) {
  return `${appHome}/data/float-space/images`;
}

// The best image type among the clipboard's types (one per line), with the
// file extension for it; null when it holds no image Float Space saves.
export function pickImageType(listing) {
  const types = new Set(String(listing ?? "").split(/\r?\n/).map(line => line.trim().toLowerCase().split(";")[0]));
  const found = IMAGE_TYPES.find(([type]) => types.has(type));
  return found ? { type: found[0], ext: found[1] } : null;
}

function pad(value, width = 2) {
  return String(value).padStart(width, "0");
}

export function imageName(date, ext, random = Math.random) {
  const tag = Array.from({ length: 4 }, () => "0123456789abcdefghijklmnopqrstuvwxyz"[Math.floor(random() * 36) % 36]).join("");
  return `paste-${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}-${pad(date.getMilliseconds(), 3)}-${tag}.${ext}`;
}

// When the image was pasted (ms), from its name; null for any other file.
export function imageTime(name) {
  const match = NAME.exec(name);
  if (!match) return null;
  const [, y, mo, d, h, mi, s, ms] = match.map(Number);
  const time = new Date(y, mo - 1, d, h, mi, s, ms).getTime();
  return Number.isFinite(time) ? time : null;
}

// The pasted images to delete: older than maxAge and named in no note. A note
// keeps an image while its file name appears anywhere in the note's text.
export function staleImages(names, texts, now, maxAge = IMAGE_MAX_AGE) {
  const all = texts.join("\n");
  return names.filter(name => {
    const time = imageTime(name);
    return time !== null && now - time > maxAge && !all.includes(name);
  });
}
