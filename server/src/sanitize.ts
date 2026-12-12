import sanitizeHtml from 'sanitize-html';

// Must match the editor schema (TipTap StarterKit + Underline). No attributes at all.
const ALLOWED_TAGS = [
  'p', 'h1', 'h2', 'h3', 'strong', 'b', 'em', 'i', 'u',
  'ul', 'ol', 'li', 'br', 'blockquote', 'code', 'pre',
];

/**
 * Run on every write and import. Disallowed tags are dropped (their text kept); script/style
 * contents go too. h4–h6 become h3 rather than being dropped, since the editor only has h1–h3.
 */
export function sanitizeContent(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {},
    disallowedTagsMode: 'discard',
    transformTags: {
      h4: sanitizeHtml.simpleTransform('h3', {}),
      h5: sanitizeHtml.simpleTransform('h3', {}),
      h6: sanitizeHtml.simpleTransform('h3', {}),
    },
  });
}
