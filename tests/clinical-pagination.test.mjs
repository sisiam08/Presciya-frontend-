import test from "node:test";
import assert from "node:assert/strict";
import {
  estimateTextHeight,
  paginateByHeight,
  splitClinicalText,
} from "../src/components/prescription/editor/clinical-pagination.ts";

test("short clinical text stays on one chunk and one page", () => {
  const value = "Fever and cough for two days.";
  const chunks = splitClinicalText(value);
  assert.equal(chunks.length, 1);
  const pages = paginateByHeight(
    chunks.map((chunk) => ({ height: 30 + estimateTextHeight(chunk.text) })),
    760,
  );
  assert.equal(pages.length, 1);
});

test("medium clinical text splits into readable ordered chunks", () => {
  const value = Array.from(
    { length: 40 },
    (_, index) => `Line ${index + 1}: patient reports intermittent symptoms.`,
  ).join("\n");
  const chunks = splitClinicalText(value, 400);
  assert.ok(chunks.length > 1);
  assert.equal(chunks.map((chunk) => chunk.text).join(""), value);
  for (const chunk of chunks) {
    assert.ok(chunk.text.length <= 400);
  }
});

test("extremely long clinical text paginates without dropping content", () => {
  const value = "Very long clinical observation. ".repeat(2500);
  const chunks = splitClinicalText(value, 1500);
  const blocks = chunks.map((chunk, index) => ({
    height: 30 + estimateTextHeight(chunk.text),
    index,
  }));
  const pages = paginateByHeight(blocks, 700);
  assert.ok(chunks.length > 10);
  assert.ok(pages.length > 2);
  assert.equal(chunks.map((chunk) => chunk.text).join(""), value);
  assert.equal(pages.flat().length, chunks.length);
  for (const page of pages) {
    const height = page.reduce((total, block) => total + block.height, 0);
    assert.ok(height <= 700 || page.length === 1);
  }
});
