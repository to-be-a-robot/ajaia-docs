// Pure and DOM-free (runs in Node tests). Input is editor HTML, so it only contains the
// schema's tags (p, h1–h3, ul/ol/li, blockquote, pre/code, strong/em/u, br).

export const AUTO_TITLE_MAX = 100;

const BLOCK_BREAK = /<br\s*\/?>|<\/(?:p|h[1-6]|li|blockquote|pre|div)>/gi;
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", nbsp: ' ' };

function decodeEntities(text: string): string {
  return text.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (match, name: string) => {
    const known = ENTITIES[name.toLowerCase()];
    if (known !== undefined) return known;
    if (name.startsWith('#x') || name.startsWith('#X')) return String.fromCodePoint(parseInt(name.slice(2), 16));
    if (name.startsWith('#')) return String.fromCodePoint(parseInt(name.slice(1), 10));
    return match;
  });
}

/**
 * The first non-empty line of the body's plain text, trimmed, with inner whitespace collapsed,
 * cut to 100 characters. null if the document has no text.
 */
export function deriveTitle(html: string): string | null {
  const text = decodeEntities(html.replace(BLOCK_BREAK, '\n').replace(/<[^>]*>/g, ''));
  for (const line of text.split('\n')) {
    const clean = line.replace(/\s+/g, ' ').trim();
    if (clean) return Array.from(clean).slice(0, AUTO_TITLE_MAX).join('').trimEnd();
  }
  return null;
}
