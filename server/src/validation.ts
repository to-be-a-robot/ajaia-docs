import { z } from 'zod';

const MAX_CONTENT_BYTES = 1024 * 1024; // 1 MB

export const title = z
  .string()
  .trim()
  .min(1, 'Title is required')
  .max(200, 'Title must be at most 200 characters');

const contentHtml = z
  .string()
  .refine((s) => Buffer.byteLength(s, 'utf8') <= MAX_CONTENT_BYTES, 'Content must be at most 1 MB');

const id = z.string().min(1).max(64);

export const docParams = z.object({ id });
export const shareParams = z.object({ id, userId: id });

export const loginBody = z.object({ email: z.string().trim().toLowerCase().pipe(z.email()) });

export const createDocBody = z.object({ title: title.optional() });

export const updateDocBody = z
  .object({
    title: title.optional(),
    contentHtml: contentHtml.optional(),
    version: z.number().int().positive().optional(),
  })
  .refine((b) => b.title !== undefined || b.contentHtml !== undefined, {
    message: 'Provide a title or contentHtml to update',
  })
  .refine((b) => b.contentHtml === undefined || b.version !== undefined, {
    message: 'version is required when saving contentHtml',
    path: ['version'],
  });

export const upsertShareBody = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  role: z.enum(['editor', 'viewer']),
});
