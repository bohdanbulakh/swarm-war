import 'reflect-metadata';
import { Module, type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AuthController } from '../src/auth/auth.controller';
import { AuthGuard } from '../src/auth/auth.guard';
import { AuthService } from '../src/auth/auth.service';
import { RateLimitGuard } from '../src/auth/rate-limit.guard';
import { ErrorCode } from '../src/error-code';
import { UsersService } from '../src/users/users.service';
import { FakeUsers } from './fakes';

// The HTTP API as main.ts serves it (prefix /api), with the database replaced by FakeUsers.
const users = new FakeUsers();

@Module({
  imports: [JwtModule.register({ secret: 'test-secret', signOptions: { expiresIn: '30d' } })],
  controllers: [AuthController],
  providers: [{ provide: UsersService, useValue: users }, AuthService, AuthGuard, RateLimitGuard],
})
class TestModule {}

let app: INestApplication;
let base: string;

beforeAll(async () => {
  app = await NestFactory.create(TestModule, { logger: false });
  app.setGlobalPrefix('api');
  await app.listen(0, '127.0.0.1');
  base = `${await app.getUrl()}/api`;
});

afterAll(() => app.close());

async function call(method: string, path: string, body?: unknown, token?: string) {
  const response = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json()) as any };
}

describe('HTTP API', () => {
  it('answers the health check', async () => {
    expect(await call('GET', '/health')).toEqual({ status: 200, body: { ok: true } });
  });

  it('registers (201), signs in (200) and shows the player at /me', async () => {
    const registered = await call('POST', '/auth/register', { name: 'HttpBee', password: 'secret1' });
    expect(registered.status).toBe(201);
    expect(registered.body.user).toMatchObject({ name: 'HttpBee', rating: 1000 });

    const login = await call('POST', '/auth/login', { name: 'httpbee', password: 'secret1' });
    expect(login.status).toBe(200);

    const me = await call('GET', '/me', undefined, login.body.token);
    expect(me).toEqual({ status: 200, body: registered.body.user });
  });

  it('sends error codes the site understands', async () => {
    await call('POST', '/auth/register', { name: 'Taken', password: 'secret1' });
    expect(await call('POST', '/auth/register', { name: 'taken', password: 'secret1' })).toMatchObject({ status: 409, body: { code: ErrorCode.NAME_TAKEN } });
    expect(await call('POST', '/auth/register', { name: '!', password: 'secret1' })).toMatchObject({ status: 400, body: { code: ErrorCode.BAD_NAME } });
    expect(await call('POST', '/auth/login', { name: 'Taken', password: 'wrong12' })).toMatchObject({ status: 401, body: { code: ErrorCode.WRONG_CREDENTIALS } });
    expect(await call('GET', '/me')).toMatchObject({ status: 401, body: { code: ErrorCode.UNAUTHORIZED } });
  });

  it('answers 404 at /me for a valid token of a deleted player', async () => {
    const session = await call('POST', '/auth/register', { name: 'Ghost', password: 'secret1' });
    users.users.splice(users.users.findIndex((user) => user.name === 'Ghost'), 1);
    expect(await call('GET', '/me', undefined, session.body.token)).toMatchObject({ status: 404, body: { code: ErrorCode.UNAUTHORIZED } });
  });

  it('lists only players with rated battles, best first, and clamps the limit to 1..100', async () => {
    users.add('Low', { rating: 900, losses: 1 });
    users.add('High', { rating: 1200, wins: 3 });
    users.add('Fresh', { rating: 5000 }); // no battles yet
    const board = await call('GET', '/leaderboard');
    expect(board.body.map((user: { name: string }) => user.name)).toEqual(['High', 'Low']);
    expect(board.body[0]).not.toHaveProperty('passwordHash');

    expect((await call('GET', '/leaderboard?limit=1')).body).toHaveLength(1);
    expect((await call('GET', '/leaderboard?limit=0')).body).toHaveLength(2); // 0 means the default
    expect((await call('GET', '/leaderboard?limit=-5')).body).toHaveLength(1);
    expect((await call('GET', '/leaderboard?limit=abc')).body).toHaveLength(2);
  });

  it('answers 429 after 20 sign-in attempts from one address', async () => {
    // The tests above already used some of this address's attempts; keep going until the guard steps in.
    const statuses: number[] = [];
    for (let i = 0; i < 21; i++) statuses.push((await call('POST', '/auth/login', { name: 'nobody', password: 'secret1' })).status);
    expect(statuses).toContain(429);
    expect((await call('POST', '/auth/login', { name: 'nobody', password: 'secret1' })).body).toEqual({ code: ErrorCode.TOO_MANY_ATTEMPTS });
    expect((await call('GET', '/health')).status).toBe(200); // other routes are not limited
  });
});
