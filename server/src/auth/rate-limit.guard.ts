import { type CanActivate, type ExecutionContext, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { ErrorCode } from '../error-code';

const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 20;

/** At most 20 sign-in or sign-up attempts per address in 10 minutes: slows down password guessing. */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly attempts = new Map<string, number[]>();

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const key = request.ip ?? 'unknown';
    const now = Date.now();
    const recent = (this.attempts.get(key) ?? []).filter((time) => time > now - WINDOW_MS);
    if (recent.length >= MAX_ATTEMPTS) throw new HttpException({ code: ErrorCode.TooManyAttempts }, HttpStatus.TOO_MANY_REQUESTS);
    recent.push(now);
    this.attempts.set(key, recent);
    if (this.attempts.size > 10_000) this.attempts.clear();
    return true;
  }
}
