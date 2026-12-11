import { Prisma } from '@prisma/client';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { errorHandler } from '../src/errors.js';
import { errorShape } from './helpers.js';

// The "doc deleted between access check and write" race can't be triggered reliably
// through the API, so throw the Prisma error the race would produce.
describe('errorHandler', () => {
  it('maps Prisma P2025 (record not found) to 404 NOT_FOUND', async () => {
    const app = express();
    app.get('/boom', () => {
      throw new Prisma.PrismaClientKnownRequestError('Record to update not found.', {
        code: 'P2025',
        clientVersion: Prisma.prismaVersion.client,
      });
    });
    app.use(errorHandler);

    const res = await request(app).get('/boom');
    expect(res.status).toBe(404);
    expect(res.body).toEqual(errorShape('NOT_FOUND'));
  });
});
