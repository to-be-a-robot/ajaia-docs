import { Placeholder } from '@tiptap/extensions';
import StarterKit from '@tiptap/starter-kit';

// The editor schema must match the server's sanitizer allowlist (server/src/sanitize.ts):
// p, h1–h3, strong/b, em/i, u, ul/ol/li, br, blockquote, code, pre. TipTap v3's StarterKit also
// ships Strike (<s>), HorizontalRule (<hr>) and Link (<a>), which the server would strip on save,
// so formatting would silently vanish after a reload. They're turned off here.
// Underline is part of StarterKit in v3, so it isn't added separately.
export const editorExtensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    strike: false,
    horizontalRule: false,
    link: false,
  }),
  // Decoration only (a CSS ::before), never part of the saved HTML. Hidden for viewers.
  Placeholder.configure({ placeholder: 'Start writing…' }),
];
