import { type CanActivate, type ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { ErrorCode } from '../error-code';
import { AuthService } from './auth.service';

/** Lets through requests with a valid "Authorization: Bearer <token>"; puts the user id in request.userId. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { userId?: number }>();
    const token = request.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    const userId = token ? await this.auth.verifyToken(token) : null;
    if (userId === null) throw new UnauthorizedException({ code: ErrorCode.Unauthorized });
    request.userId = userId;
    return true;
  }
}
