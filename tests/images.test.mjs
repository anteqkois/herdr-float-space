import test from "node:test";
import assert from "node:assert/strict";
import { IMAGE_MAX_AGE, imagesDir, pickImageType, imageName, imageTime, staleImages, imageToken, imageContent, insertPath, MAC_CLIPBOARD } from "../mods/float-space/images.js";

test("imageToken keeps the path as text and shows the file name", () => {
  assert.deepEqual(imageToken("/a/images/paste-20250601-142233-007-iiii.png"),
    { id: "/a/images/paste-20250601-142233-007-iiii.png", text: "/a/images/paste-20250601-142233-007-iiii.png", label: "paste-20250601-142233-007-iiii.png" });
});

test("imageContent turns only pasted image paths in the folder into tokens", () => {
  const dir = "/h/.config/herdr-app/data/float-space/images";
  const one = `${dir}/paste-20250601-142233-007-iiii.png`;
  const two = `${dir}/paste-20250602-000000-000-ab12.jpg`;
  const text = `ảnh: ${one}\n${two} và /tmp/paste-20250601-142233-007-iiii.png, ${dir}/mine.png ${one}x`;
  const { text: same, tokens } = imageContent(text, dir);
  assert.equal(same, text);
  // The last one has text typed right after it, and is still one token.
  assert.deepEqual(tokens.map(span => text.slice(span.range.start, span.range.end)), [one, two, one]);
  assert.deepEqual(tokens.map(span => span.token), [imageToken(one), imageToken(two), imageToken(one)]);
  assert.deepEqual(imageContent("no images", dir), { text: "no images", tokens: [] });
});

test("insertPath uses the caret of an unchanged note and the end of a changed one", () => {
  assert.equal(insertPath("ab", "/p.png", { text: "ab", range: { start: 1, end: 1 } }), "a/p.pngb");
  assert.equal(insertPath("abc", "/p.png", { text: "abc", range: { start: 0, end: 2 } }), "/p.pngc");
  assert.equal(insertPath("abc", "/p.png", { text: "ab", range: { start: 1, end: 1 } }), "abc/p.png");
  assert.equal(insertPath("ab", "/p.png", null), "ab/p.png");
});

// The script's own choices, against a stand-in for the macOS pasteboard.
function macPaste(types) {
  const read = [];
  const data = type => ({ isNil: () => false, writeToFileAtomically: () => true, type });
  const $ = Object.assign(() => null, {
    NSPasteboard: { generalPasteboard: { types, dataForType: type => { read.push(type); return data(type); } } },
    NSBitmapImageRep: { imageRepWithData: () => ({ representationUsingTypeProperties: () => data("converted") }) },
    NSFileManager: { defaultManager: { createDirectoryAtPathWithIntermediateDirectoriesAttributesError: () => true } },
  });
  const run = new Function("ObjC", "$", `${MAC_CLIPBOARD}; return run;`)({ import() {}, deepUnwrap: value => value }, $);
  return { path: run(["/d", "paste"]), read };
}

test("the macOS script reads one type the clipboard holds, never a copied file's icon", () => {
  assert.deepEqual(macPaste(["public.tiff", "public.png"]), { path: "/d/paste.png", read: ["public.png"] });
  assert.deepEqual(macPaste(["public.jpeg", "public.tiff"]), { path: "/d/paste.jpg", read: ["public.jpeg"] });
  assert.deepEqual(macPaste(["public.tiff"]), { path: "/d/paste.png", read: ["public.tiff"] });
  assert.deepEqual(macPaste(["public.file-url", "public.tiff"]), { path: "", read: [] });
  assert.deepEqual(macPaste(["public.utf8-plain-text"]), { path: "", read: [] });
});

test("images live in the mod's data folder", () => {
  assert.equal(imagesDir("/home/u/.config/herdr-app"), "/home/u/.config/herdr-app/data/float-space/images");
});

test("pickImageType prefers PNG and ignores text", () => {
  assert.deepEqual(pickImageType("text/html\nimage/jpeg\nimage/png\n"), { type: "image/png", ext: "png" });
  assert.deepEqual(pickImageType("TARGETS\r\nimage/jpeg\r\n"), { type: "image/jpeg", ext: "jpg" });
  assert.equal(pickImageType("text/plain\nUTF8_STRING\n"), null);
  assert.equal(pickImageType("image/tiff\n"), null);
  assert.equal(pickImageType(""), null);
});

test("imageName round-trips through imageTime", () => {
  const date = new Date(2025, 5, 1, 14, 22, 33, 7);
  const name = imageName(date, "png", () => 0.5);
  assert.equal(name, "paste-20250601-142233-007-iiii.png");
  assert.equal(imageTime(name), date.getTime());
});

test("imageTime rejects files Float Space did not name", () => {
  for (const name of ["notes.json", "paste-20250601-142233-007-iiii.txt", "photo.png", "paste-20250601-142233-007-iiii.png.bak"]) {
    assert.equal(imageTime(name), null, name);
  }
});

test("staleImages deletes only old images no note mentions", () => {
  const now = new Date(2025, 5, 20).getTime();
  const old = imageName(new Date(2025, 5, 1), "png", () => 0);
  const kept = imageName(new Date(2025, 5, 2), "png", () => 0);
  const recent = imageName(new Date(now - IMAGE_MAX_AGE + 60000), "png", () => 0);
  const names = [old, kept, recent, "notes.json", "mine.png"];
  const texts = ["todo", `see /x/images/${kept} here`];
  assert.deepEqual(staleImages(names, texts, now), [old]);
});
