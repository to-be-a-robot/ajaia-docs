import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/db.js';
import { app, errorShape, resetDb } from './helpers.js';

describe('auth', () => {
  beforeEach(resetDb);

  it('login as alice sets an httpOnly cookie, and /me returns alice', async () => {
    const agent = request.agent(app);

    const login = await agent.post('/api/auth/login').send({ email: 'alice@ajaia.test' });
    expect(login.status).toBe(200);
    expect(login.body.user).toMatchObject({ email: 'alice@ajaia.test', name: 'Alice' });
    const cookies = login.get('Set-Cookie') ?? [];
    expect(cookies.join('; ')).toMatch(/HttpOnly/i);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user).toMatchObject({ email: 'alice@ajaia.test', name: 'Alice' });
  });

  it('GET /api/documents with no cookie returns 401', async () => {
    const res = await request(app).get('/api/documents');
    expect(res.status).toBe(401);
    expect(res.body).toEqual(errorShape('UNAUTHORIZED'));
  });

  it('a tampered or unsigned session cookie returns 401', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: 'alice@ajaia.test' });
    const raw = (login.get('Set-Cookie') ?? [])[0] ?? '';
    const value = decodeURIComponent(raw.split(';')[0]!.split('=').slice(1).join('='));
    expect(value).toMatch(/^s:.+\..+$/); // signed: s:<userId>.<signature>

    const aliceId = value.slice(2, value.lastIndexOf('.'));
    const bob = await prisma.user.findUniqueOrThrow({ where: { email: 'bob@ajaia.test' } });
    const signature = value.slice(value.lastIndexOf('.') + 1);
    const forged = [
      `s:${bob.id}.${signature}`, // alice's signature on bob's id
      `s:${aliceId}.${signature.slice(0, -2)}xx`, // corrupted signature
      aliceId, // unsigned
    ];

    for (const cookie of forged) {
      const res = await request(app)
        .get('/api/documents')
        .set('Cookie', `uid=${encodeURIComponent(cookie)}`);
      expect(res.status, cookie).toBe(401);
      expect(res.body).toEqual(errorShape('UNAUTHORIZED'));
    }
  });
});
