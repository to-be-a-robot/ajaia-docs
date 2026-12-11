import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app, resetDb } from './helpers.js';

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
});
