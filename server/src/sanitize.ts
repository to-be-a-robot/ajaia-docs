import sanitizeHtml from 'sanitize-html';

// Must match the editor schema (TipTap StarterKit + Underline). No attributes at all.
const ALLOWED_TAGS = [
  'p', 'h1', 'h2', 'h3', 'strong', 'b', 'em', 'i', 'u',
  'ul', 'ol', 'li', 'br', 'blockquote', 'code', 'pre',
];

/** Run on every write and import. Disallowed tags are dropped; script/style contents go too. */
export function sanitizeContent(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {},
    disallowedTagsMode: 'discard',
  });
}
