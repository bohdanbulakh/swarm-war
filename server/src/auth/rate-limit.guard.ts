import { isIPv4, isIPv6 } from 'node:net';
import { type CanActivate, type ExecutionContext, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { ErrorCode } from '../error-code';

const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 20;
const MAX_KEYS = 10_000;

/**
 * The key attempts are counted under: an IPv4 address as it is, an IPv6 address by its /64 network, since one
 * subscriber usually gets a whole /64 and could otherwise take a fresh address for every attempt.
 */
export function addressKey(ip: string | undefined): string {
  if (!ip) return 'unknown';
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped && isIPv4(mapped[1])) return mapped[1];
  if (!isIPv6(ip)) return ip;
  const [head, tail = ''] = ip.toLowerCase().split('%')[0].split('::');
  const left = head ? head.split(':') : [];
  const right = ip.includes('::') && tail ? tail.split(':') : [];
  const groups = ip.includes('::') ? [...left, ...Array(8 - left.length - right.length).fill('0'), ...right] : left;
  return `${groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

/** At most 20 sign-in or sign-up attempts per address in 10 minutes: slows down password guessing. */
@Injectable()
export class RateLimitGuard implements CanActivate {
  /** Attempt times by address key, least recently used first. */
  private readonly attempts = new Map<string, number[]>();

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const key = addressKey(request.ip);
    const now = Date.now();
    const recent = (this.attempts.get(key) ?? []).filter((time) => time > now - WINDOW_MS);
    // Re-inserted so the map stays in order of use; a full map forgets the address unused the longest,
    // never the ones being limited right now.
    this.attempts.delete(key);
    if (recent.length >= MAX_ATTEMPTS) {
      this.attempts.set(key, recent);
      throw new HttpException({ code: ErrorCode.TOO_MANY_ATTEMPTS }, HttpStatus.TOO_MANY_REQUESTS);
    }
    recent.push(now);
    this.attempts.set(key, recent);
    while (this.attempts.size > MAX_KEYS) this.attempts.delete(this.attempts.keys().next().value!);
    return true;
  }
}
