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

// A pasted image's path as one inline token: the note's text keeps the path,
// the editor shows the file name, and Ctrl+click opens it.
export function imageToken(path) {
  return { id: path, text: path, label: path.slice(path.lastIndexOf("/") + 1) };
}

// The editor content for a note's text: each path of an image pasted into
// `dir` becomes a token again, whatever was typed right after it. Ranges are
// UTF-16 offsets, as in JS strings.
export function imageContent(text, dir) {
  const escaped = dir.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`${escaped}/paste-\\d{8}-\\d{6}-\\d{3}-[0-9a-z]{4}\\.(?:png|jpg|webp|gif|bmp)`, "g");
  const tokens = [];
  for (const match of text.matchAll(pattern)) {
    if (imageTime(match[0].slice(dir.length + 1)) === null) continue;
    tokens.push({ range: { start: match.index, end: match.index + match[0].length }, token: imageToken(match[0]) });
  }
  return { text, tokens };
}

// A note's text with a pasted image's path put in where the caret was when
// the paste began, or at the end when the text has changed since.
export function insertPath(text, path, at) {
  const { start, end } = at && at.text === text ? at.range : { start: text.length, end: text.length };
  return text.slice(0, start) + path + text.slice(end);
}

// Saves the clipboard's image on macOS as DIR/BASE.png or .jpg and prints that
// path; prints nothing when there is no image. Run by
// `osascript -l JavaScript -e`. It reads one type the clipboard really holds:
// AppleScript's `clipboard info` converts the image to every type macOS knows
// first, which takes seconds. A copied file is no image: its icon would be.
export const MAC_CLIPBOARD = `function run([dir, base]) {
  ObjC.import("AppKit");
  const clipboard = $.NSPasteboard.generalPasteboard;
  const types = ObjC.deepUnwrap(clipboard.types) || [];
  if (types.includes("public.file-url")) return "";
  const type = ["public.png", "public.jpeg", "public.tiff"].find(name => types.includes(name));
  if (!type) return "";
  let image = clipboard.dataForType(type);
  if (type === "public.tiff" && !image.isNil()) {
    image = $.NSBitmapImageRep.imageRepWithData(image).representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $());
  }
  if (image.isNil()) throw new Error("The clipboard image is empty");
  const path = dir + "/" + base + (type === "public.jpeg" ? ".jpg" : ".png");
  $.NSFileManager.defaultManager.createDirectoryAtPathWithIntermediateDirectoriesAttributesError(dir, true, $(), null);
  if (!image.writeToFileAtomically(path, true)) throw new Error("Could not write " + path);
  return path;
}`;

// The pasted images to delete: older than maxAge and named in no note. A note
// keeps an image while its file name appears anywhere in the note's text.
export function staleImages(names, texts, now, maxAge = IMAGE_MAX_AGE) {
  const all = texts.join("\n");
  return names.filter(name => {
    const time = imageTime(name);
    return time !== null && now - time > maxAge && !all.includes(name);
  });
}
