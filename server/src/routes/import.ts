import type { RequestHandler } from 'express';
import multer from 'multer';
import { currentUser } from '../auth.js';
import { IMPORT_TOO_LARGE_MESSAGE, IMPORT_UNSUPPORTED_MESSAGE, MAX_IMPORT_BYTES } from '../constants.js';
import { prisma } from '../db.js';
import { toDto } from '../dto.js';
import { HttpError, badRequest } from '../errors.js';
import { convertToHtml } from '../import/convert.js';
import { detectImportKind } from '../import/fileType.js';
import { titleFromFilename } from '../import/title.js';
import type { DocumentResponse } from '../types.js';

/**
 * Multer (busboy) decodes the multipart filename as latin1, but browsers send UTF-8 bytes, so
 * "Café" arrives as "CafÃ©". Re-read those bytes as UTF-8. If that yields U+FFFD, the name was
 * not UTF-8-as-latin1 (e.g. an RFC 5987 filename* that busboy already decoded): keep it as is.
 */
export function decodeFilename(name: string): string {
  const utf8 = Buffer.from(name, 'latin1').toString('utf8');
  return utf8.includes('�') ? name : utf8;
}

const unsupported = () => new HttpError(415, 'UNSUPPORTED_FILE_TYPE', IMPORT_UNSUPPORTED_MESSAGE);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMPORT_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (detectImportKind(file.originalname, file.mimetype)) cb(null, true);
    else cb(unsupported());
  },
});

/** multer.single('file'), with its errors mapped to our codes and messages. */
const receiveFile: RequestHandler = (req, res, next) => {
  upload.single('file')(req, res, (err: unknown) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') return next(new HttpError(413, 'FILE_TOO_LARGE', IMPORT_TOO_LARGE_MESSAGE));
      return next(badRequest('Upload exactly one file in the "file" field.'));
    }
    next(err);
  });
};

const createFromFile: RequestHandler = async (req, res) => {
  const file = req.file;
  if (!file) throw badRequest('Choose a file to import (.txt, .md or .docx).');
  const filename = decodeFilename(file.originalname);
  const kind = detectImportKind(filename, file.mimetype);
  if (!kind) throw unsupported();

  const contentHtml = await convertToHtml(kind, file.buffer);
  const doc = await prisma.document.create({
    data: { title: titleFromFilename(filename), contentHtml, ownerId: currentUser(req).id },
    include: { owner: true },
  });
  const body: DocumentResponse = { document: toDto(doc, 'owner') };
  res.status(201).json(body);
};

/** POST /api/documents/import (mounted behind requireUser). */
export const importDocument = [receiveFile, createFromFile];
