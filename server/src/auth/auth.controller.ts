import { Body, Controller, Get, HttpCode, NotFoundException, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ErrorCode } from '../error-code';
import { toPublic, UsersService } from '../users/users.service';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { RateLimitGuard } from './rate-limit.guard';

@Controller()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
  ) {}

  @Post('auth/register')
  @UseGuards(RateLimitGuard)
  register(@Body() body: unknown) {
    return this.auth.register(body);
  }

  @Post('auth/login')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  login(@Body() body: unknown) {
    return this.auth.login(body);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  async me(@Req() request: { userId: number }) {
    const user = await this.users.findById(request.userId);
    if (!user) throw new NotFoundException({ code: ErrorCode.UNAUTHORIZED });
    return toPublic(user);
  }

  @Get('leaderboard')
  leaderboard(@Query('limit') limit?: string) {
    return this.users.leaderboard(Math.min(100, Math.max(1, Number(limit) || 50)));
  }

  @Get('health')
  health() {
    return { ok: true };
  }
}
