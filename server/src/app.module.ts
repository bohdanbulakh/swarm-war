import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth/auth.controller';
import { AuthGuard } from './auth/auth.guard';
import { AuthService } from './auth/auth.service';
import { RateLimitGuard } from './auth/rate-limit.guard';
import { config } from './config';
import { DbModule } from './db/db.module';
import { GameGateway } from './game/game.gateway';
import { LobbyService } from './game/lobby.service';
import { UsersService } from './users/users.service';

@Module({
  imports: [DbModule, JwtModule.register({ secret: config.jwtSecret, signOptions: { expiresIn: '30d' } })],
  controllers: [AuthController],
  providers: [UsersService, AuthService, AuthGuard, RateLimitGuard, LobbyService, GameGateway],
})
export class AppModule {}
