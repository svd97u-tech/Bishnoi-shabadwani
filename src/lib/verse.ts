export function verseLines(
  text: string,
  options?: { splitOnSingleDanda?: boolean },
): string[] {
  const splitOnSingleDanda = options?.splitOnSingleDanda ?? true;
  const normalized = text
    .replace(/।{2,}/g, "॥")
    .replace(/\s+([।॥])/g, "$1")
    .replace(/([^\S\r\n])+/g, " ")
    .trim();

  const splitRe = splitOnSingleDanda
    ? /(?:\r?\n+|(?<=[।॥])\s*)/
    : /(?:\r?\n+|(?<=॥(?:\s*[०-९0-9]+\s*॥)?)\s*)/;

  const raw = normalized
    .split(splitRe)
    .map((s) => s.trim())
    .filter(Boolean);

  const lines: string[] = [];
  for (const part of raw) {
    if (
      /^(?:[०-९0-9]+|टेर|\(टेर\)|टेक|\(टेक\))[।॥]?$/.test(part) &&
      lines.length > 0
    ) {
      lines[lines.length - 1] = `${lines[lines.length - 1]} ${part}`;
    } else if (/^[।॥]+$/.test(part) && lines.length > 0) {
      lines[lines.length - 1] = `${lines[lines.length - 1]}${part}`;
    } else {
      lines.push(part);
    }
  }
  return lines.length > 0 ? lines : [text];
}

const SIZES = [
  "text-lg leading-relaxed",
  "text-verse",
  "text-2xl leading-relaxed",
  "text-3xl leading-relaxed",
] as const;

export function verseSizeClass(scale: number): string {
  return SIZES[Math.min(3, Math.max(0, scale))] ?? SIZES[1];
}
