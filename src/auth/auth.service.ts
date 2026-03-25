import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export interface TokenResponse {
  accessToken: string;
  expiresIn: string;
  user: AuthUser;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  /** Called by LocalStrategy — returns stripped user object or null */
  async validateUser(email: string, password: string): Promise<AuthUser | null> {
    const user = await this.usersService.findByEmail(email);
    if (!user || !user.isActive) return null;

    const valid = await this.usersService.validatePassword(password, user.password);
    if (!valid) return null;

    return { id: user.id, email: user.email, name: user.name };
  }

  async register(dto: RegisterDto): Promise<TokenResponse> {
    const user = await this.usersService.create(dto.email, dto.password, dto.name);
    return this.buildTokenResponse({ id: user.id, email: user.email, name: user.name });
  }

  async login(user: AuthUser): Promise<TokenResponse> {
    return this.buildTokenResponse(user);
  }

  private buildTokenResponse(user: AuthUser): TokenResponse {
    const accessToken = this.jwtService.sign({ sub: user.id, email: user.email });
    const expiresIn = this.configService.get<string>('jwt.expiresIn');
    return { accessToken, expiresIn, user };
  }
}
