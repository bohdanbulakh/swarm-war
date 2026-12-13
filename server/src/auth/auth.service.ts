import { hash, verify } from '@node-rs/argon2';
import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { z } from 'zod';
import { ErrorCode } from '../error-code';
import { toPublic, UsersService, type PublicUser } from '../users/users.service';

/** Letters of any alphabet, digits, _ and -, 3 to 20 of them. */
export const credentials = z.object({
  name: z.string().trim().regex(/^[\p{L}\p{N}_-]{3,20}$/u, 'name'),
  password: z.string().min(6, 'password').max(100, 'password'),
});

export interface Session {
  token: string;
  user: PublicUser;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  async register(body: unknown): Promise<Session> {
    const { name, password } = this.parse(body);
    const user = await this.users.create(name, await hash(password));
    if (!user) throw new ConflictException({ code: ErrorCode.NAME_TAKEN });
    return this.session(user.id, toPublic(user));
  }

  async login(body: unknown): Promise<Session> {
    const { name, password } = this.parse(body);
    const user = await this.users.findByName(name);
    if (!user || !(await verify(user.passwordHash, password))) throw new UnauthorizedException({ code: ErrorCode.WRONG_CREDENTIALS });
    return this.session(user.id, toPublic(user));
  }

  /** User id from a token, or null if it is invalid or expired. */
  async verifyToken(token: string): Promise<number | null> {
    try {
      const payload = await this.jwt.verifyAsync<{ sub: number }>(token);
      return payload.sub;
    } catch {
      return null;
    }
  }

  private parse(body: unknown) {
    const result = credentials.safeParse(body);
    if (!result.success) throw new BadRequestException({ code: result.error.issues[0].message === 'name' ? ErrorCode.BAD_NAME : ErrorCode.BAD_PASSWORD });
    return result.data;
  }

  private async session(id: number, user: PublicUser): Promise<Session> {
    return { token: await this.jwt.signAsync({ sub: id }), user };
  }
}
