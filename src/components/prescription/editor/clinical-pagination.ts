export type TextChunk = { start: number; end: number; text: string };

export function splitClinicalText(value: string, maxChars = 1500): TextChunk[] {
  if (!value) return [{ start: 0, end: 0, text: "" }];
  const chunks: TextChunk[] = [];
  let start = 0;
  while (start < value.length) {
    let end = Math.min(value.length, start + maxChars);
    if (end < value.length) {
      const newline = value.lastIndexOf("\n", end);
      if (newline > start + maxChars * 0.5) {
        end = newline + 1;
      } else {
        const space = value.lastIndexOf(" ", end);
        if (space > start + maxChars * 0.5) end = space + 1;
      }
    }
    chunks.push({ start, end, text: value.slice(start, end) });
    start = end;
  }
  return chunks;
}

export function estimateTextHeight(text: string, charsPerLine = 58) {
  if (!text.trim()) return 0;
  const lines = text
    .split(/\r?\n/)
    .reduce(
      (total, line) =>
        total + Math.max(1, Math.ceil(line.length / charsPerLine)),
      0,
    );
  return lines * 14;
}

export function paginateByHeight<T extends { height: number }>(
  blocks: T[],
  capacity: number,
): T[][] {
  const pages: T[][] = [];
  let current: T[] = [];
  let used = 0;
  for (const block of blocks) {
    if (current.length > 0 && used + block.height > capacity) {
      pages.push(current);
      current = [];
      used = 0;
    }
    current.push(block);
    used += block.height;
  }
  if (current.length > 0) pages.push(current);
  return pages.length ? pages : [[]];
}
