import test from "node:test";
import assert from "node:assert/strict";
import { savedCaret } from "../mods/float-space/notes.js";

test("savedCaret returns the range saved with an unchanged note", () => {
  const carets = { a: { range: { start: 5, end: 5 }, text: "hello world" } };
  assert.deepEqual(savedCaret(carets, "a", "hello world"), { start: 5, end: 5 });
});

test("savedCaret gives nothing once the text changed or nothing was saved", () => {
  const carets = { a: { range: { start: 5, end: 5 }, text: "hello world" } };
  assert.equal(savedCaret(carets, "a", "hello"), null);
  assert.equal(savedCaret(carets, "b", "hello world"), null);
  assert.equal(savedCaret(undefined, "a", "hello world"), null);
});
