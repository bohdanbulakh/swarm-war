import { HttpStatus, type ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthGuard } from '../src/auth/auth.guard';
import { AuthService, credentials } from '../src/auth/auth.service';
import { addressKey, RateLimitGuard } from '../src/auth/rate-limit.guard';
import { ErrorCode } from '../src/error-code';
import { FakeUsers } from './fakes';

const jwt = new JwtService({ secret: 'test-secret', signOptions: { expiresIn: '30d' } });

function setup() {
  const users = new FakeUsers();
  return { users, auth: new AuthService(users.asService(), jwt) };
}

/** The error code an HttpException carries in its body, and its status. */
async function failure(promise: Promise<unknown>) {
  const error: any = await promise.then(
    () => expect.unreachable('expected a rejection'),
    (e) => e,
  );
  return { status: error.getStatus(), code: error.getResponse().code };
}

function httpContext(request: object): ExecutionContext {
  return { switchToHttp: () => ({ getRequest: () => request }) } as unknown as ExecutionContext;
}

describe('credentials', () => {
  it.each(['bee', 'Бджілка_01', 'queen-bee', 'a'.repeat(20), '  trimmed  '])('accepts the name %j', (name) => {
    expect(credentials.safeParse({ name, password: 'secret1' }).success).toBe(true);
  });

  it.each(['ab', 'a'.repeat(21), 'with space', 'semi;colon', 'emoji🐝', ''])('rejects the name %j', (name) => {
    const result = credentials.safeParse({ name, password: 'secret1' });
    expect(result.success).toBe(false);
    expect(result.error!.issues[0].message).toBe('name');
  });

  it('trims the name', () => {
    expect(credentials.parse({ name: '  bee  ', password: 'secret1' }).name).toBe('bee');
  });

  it.each(['12345', 'x'.repeat(101)])('rejects a password of %d characters', (password) => {
    expect(credentials.safeParse({ name: 'bee', password }).error!.issues[0].message).toBe('password');
  });
});

describe('AuthService', () => {
  it('registers a player and returns a token for their id', async () => {
    const { auth, users } = setup();
    const session = await auth.register({ name: 'Bee', password: 'secret1' });
    expect(session.user).toEqual({ id: 1, name: 'Bee', rating: 1000, wins: 0, losses: 0, draws: 0 });
    expect(session.user).not.toHaveProperty('passwordHash');
    expect(await auth.verifyToken(session.token)).toBe(1);
    expect(users.users[0].passwordHash).not.toContain('secret1');
    expect(users.users[0].passwordHash).toMatch(/^\$argon2/);
  });

  it('refuses a name that is taken in any case', async () => {
    const { auth } = setup();
    await auth.register({ name: 'Bee', password: 'secret1' });
    expect(await failure(auth.register({ name: 'bEE', password: 'other12' }))).toEqual({ status: HttpStatus.CONFLICT, code: ErrorCode.NAME_TAKEN });
  });

  it('tells a bad name from a bad password', async () => {
    const { auth } = setup();
    expect(await failure(auth.register({ name: 'x', password: 'secret1' }))).toEqual({ status: HttpStatus.BAD_REQUEST, code: ErrorCode.BAD_NAME });
    expect(await failure(auth.register({ name: 'bee', password: '1' }))).toEqual({ status: HttpStatus.BAD_REQUEST, code: ErrorCode.BAD_PASSWORD });
    expect(await failure(auth.register(null))).toMatchObject({ status: HttpStatus.BAD_REQUEST });
    expect(await failure(auth.register({ name: 42, password: 'secret1' }))).toMatchObject({ status: HttpStatus.BAD_REQUEST });
  });

  it('signs in with the right password, the name in any case', async () => {
    const { auth } = setup();
    await auth.register({ name: 'Bee', password: 'secret1' });
    const session = await auth.login({ name: 'BEE', password: 'secret1' });
    expect(session.user.name).toBe('Bee');
    expect(await auth.verifyToken(session.token)).toBe(1);
  });

  it('gives the same answer for a wrong password and an unknown name', async () => {
    const { auth } = setup();
    await auth.register({ name: 'Bee', password: 'secret1' });
    const wrongPassword = await failure(auth.login({ name: 'Bee', password: 'secret2' }));
    const unknownName = await failure(auth.login({ name: 'Wasp', password: 'secret1' }));
    expect(wrongPassword).toEqual({ status: HttpStatus.UNAUTHORIZED, code: ErrorCode.WRONG_CREDENTIALS });
    expect(unknownName).toEqual(wrongPassword);
  });

  it('rejects tokens that are forged, expired or not tokens at all', async () => {
    const { auth } = setup();
    const forged = await new JwtService({ secret: 'another-secret' }).signAsync({ sub: 1 });
    const expired = await jwt.signAsync({ sub: 1 }, { expiresIn: -10 });
    expect(await auth.verifyToken(forged)).toBeNull();
    expect(await auth.verifyToken(expired)).toBeNull();
    expect(await auth.verifyToken('not.a.token')).toBeNull();
  });
});

describe('AuthGuard', () => {
  it('puts the user id from a Bearer token on the request', async () => {
    const { auth } = setup();
    const guard = new AuthGuard(auth);
    const request: any = { headers: { authorization: `Bearer ${await jwt.signAsync({ sub: 7 })}` } };
    expect(await guard.canActivate(httpContext(request))).toBe(true);
    expect(request.userId).toBe(7);
  });

  it.each([undefined, '', 'Bearer ', 'Basic abc', 'Bearer not-a-token'])('refuses the header %j', async (authorization) => {
    const guard = new AuthGuard(setup().auth);
    const error: any = await guard.canActivate(httpContext({ headers: { authorization } })).catch((e) => e);
    expect(error.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
    expect(error.getResponse()).toEqual({ code: ErrorCode.UNAUTHORIZED });
  });
});

describe('RateLimitGuard', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const attempt = (guard: RateLimitGuard, ip: string) => {
    try {
      return guard.canActivate(httpContext({ ip }));
    } catch (error: any) {
      return error.getStatus() as number;
    }
  };

  it('allows 20 attempts per address in 10 minutes, then answers 429', () => {
    const guard = new RateLimitGuard();
    for (let i = 0; i < 20; i++) expect(attempt(guard, '1.2.3.4')).toBe(true);
    expect(attempt(guard, '1.2.3.4')).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(attempt(guard, '5.6.7.8')).toBe(true); // another address is counted apart
  });

  it('forgets attempts older than the window', () => {
    const guard = new RateLimitGuard();
    for (let i = 0; i < 20; i++) attempt(guard, '1.2.3.4');
    vi.advanceTimersByTime(10 * 60 * 1000 - 1);
    expect(attempt(guard, '1.2.3.4')).toBe(HttpStatus.TOO_MANY_REQUESTS);
    vi.advanceTimersByTime(2);
    expect(attempt(guard, '1.2.3.4')).toBe(true);
  });

  it('sends the code the site shows', () => {
    const guard = new RateLimitGuard();
    for (let i = 0; i < 20; i++) attempt(guard, 'x');
    expect(() => guard.canActivate(httpContext({ ip: 'x' }))).toThrow(expect.objectContaining({ response: { code: ErrorCode.TOO_MANY_ATTEMPTS } }));
  });

  it('counts a whole IPv6 /64 network as one address', () => {
    const guard = new RateLimitGuard();
    for (let i = 0; i < 20; i++) expect(attempt(guard, `2001:db8:1:2::${i.toString(16)}`)).toBe(true);
    expect(attempt(guard, '2001:db8:1:2:ffff:ffff:ffff:ffff')).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(attempt(guard, '2001:db8:1:3::1')).toBe(true); // the next /64 is someone else
  });

  it('keeps limiting an address while thousands of others come and go', () => {
    const guard = new RateLimitGuard();
    for (let i = 0; i < 20; i++) attempt(guard, '1.2.3.4');
    // a blocked address that keeps trying stays at the recent end and is never the one forgotten
    for (let i = 0; i < 30_000; i++) {
      attempt(guard, `10.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}`);
      if (i % 1000 === 0) expect(attempt(guard, '1.2.3.4')).toBe(HttpStatus.TOO_MANY_REQUESTS);
    }
  });

  it('forgets the address unused the longest when the table is full', () => {
    const guard = new RateLimitGuard();
    for (let i = 0; i < 20; i++) attempt(guard, '1.2.3.4');
    for (let i = 0; i < 10_000; i++) attempt(guard, `10.0.${(i >> 8) & 255}.${i & 255}`);
    expect((guard as any).attempts.size).toBe(10_000);
    expect(attempt(guard, '1.2.3.4')).toBe(true); // pushed out by 10 000 newer ones
  });
});

describe('addressKey', () => {
  it.each([
    ['1.2.3.4', '1.2.3.4'],
    ['::ffff:1.2.3.4', '1.2.3.4'],
    ['2001:db8::1', '2001:db8:0:0::/64'],
    ['2001:0db8:0001:0002:0003:0004:0005:0006', '2001:db8:1:2::/64'],
    ['2001:DB8:1:2::abcd', '2001:db8:1:2::/64'],
    ['fe80::1%eth0', 'fe80:0:0:0::/64'],
    ['::1', '0:0:0:0::/64'],
    [undefined, 'unknown'],
  ])('%s -> %s', (ip, key) => {
    expect(addressKey(ip)).toBe(key);
  });
});
