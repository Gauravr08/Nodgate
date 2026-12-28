// Shared by offline fitting and bounded inference. Discard identifiers and numbers.
export function sentences(text: string): string[][] {
  return text.slice(0, 16384).toLowerCase().split(/[.!?\n]+/).flatMap(line => {
    const words = line.match(/\b[a-z]{2,18}\b/g) ?? [];
    return words.length >= 3 ? [Array.from(new Set(words))] : [];
  });
}

export function evidence(words: string[], weights: Map<string, number>) {
  let sum = 0;
  for (const word of words) sum += weights.get(word) ?? 0;
  return sum;
}
