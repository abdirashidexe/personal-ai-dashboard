export interface Chunk {
  index: number;
  source: string;
}

/**
 * Splits raw input text into discrete chunks.
 * Strategy:
 * 1. Split on newlines.
 * 2. Each non-empty line is then split on sentence boundaries
 *    (period / exclamation / question mark followed by a space and capital).
 * 3. Trim each piece; drop only chunks that are empty or pure whitespace.
 * 4. Every non-empty input segment produces exactly one chunk.
 */
export function splitInput(text: string): Chunk[] {
  if (!text || !text.trim()) return [];

  const lines = text.split("\n");
  const chunks: Chunk[] = [];
  let index = 0;

  for (const line of lines) {
    if (!line.trim()) continue;

    // Split on sentence boundaries: `. `, `! `, `? ` followed by uppercase
    const sentences = line
      .split(/(?<=[.!?])\s+(?=[A-Z])/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    for (const sentence of sentences) {
      chunks.push({ index, source: sentence });
      index++;
    }
  }

  return chunks;
}
