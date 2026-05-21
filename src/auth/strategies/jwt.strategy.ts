import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';

// Extract JWT: first check cookie, then fall back to Bearer header
const cookieOrBearerExtractor = (req: Request): string | null => {
  // Try cookie first (httpOnly cookie approach)
  const cookieToken = (req as any)?.cookies?.['access_token'];
  if (cookieToken) return cookieToken;
  // Fall back to Authorization: Bearer <token>
  return ExtractJwt.fromAuthHeaderAsBearerToken()(req);
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(configService: ConfigService) {
    const secret = configService.get<string>('JWT_SECRET');
    if (!secret) {
      throw new Error('JWT_SECRET environment variable is not set. Application cannot start.');
    }
    super({
      jwtFromRequest: cookieOrBearerExtractor,
      ignoreExpiration: false,
      secretOrKey: secret,
    } as any);
  }

  async validate(payload: {
    sub: string;
    role: string;
    userId: string;
    facilityId?: string;
    entityId?: string;
  }) {
    return {
      id: payload.sub,
      role: payload.role,
      userId: payload.userId,
      facilityId: payload.facilityId,
      entityId: payload.entityId,
    };
  }
}
