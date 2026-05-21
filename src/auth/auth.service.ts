import {
  Injectable,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { createHash } from 'crypto';
import { UsersService } from '../users/users.service.js';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from '../users/schemas/user.schema.js';
import { ActivityLogService } from '../activity-log/activity-log.service.js';
import { ActivityAction } from '../activity-log/schemas/activity-log.schema.js';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private activityLogService: ActivityLogService,
  ) {}

  private buildAccessPayload(user: UserDocument) {
    return {
      sub: user._id.toString(),
      role: user.role,
      userId: user.userId,
      facilityId: user.facilityId?.toString(),
      entityId: user.entityId?.toString(),
    };
  }

  private signAccessToken(payload: object): string {
    return this.jwtService.sign(payload, {
      secret: this.configService.get<string>('JWT_SECRET'),
      expiresIn: this.configService.get<string>('JWT_EXPIRATION', '15m') as any,
    });
  }

  private signRefreshToken(payload: object): string {
    const secret = this.configService.get<string>('JWT_SECRET') + '_refresh';
    return this.jwtService.sign(payload, {
      secret,
      expiresIn: this.configService.get<string>('JWT_REFRESH_EXPIRATION', '7d') as any,
    });
  }

  async validateUser(userId: string, password: string): Promise<UserDocument> {
    const user = await this.usersService.findByUserId(userId);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (!user.isActive) {
      throw new UnauthorizedException('Account is deactivated. Contact your administrator.');
    }
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return user;
  }

  async login(userId: string, password: string) {
    const user = await this.validateUser(userId, password);

    const accessPayload = this.buildAccessPayload(user);
    const refreshPayload = {
      sub: user._id.toString(),
      userId: user.userId,
      tokenVersion: 1,
    };

    const accessToken = this.signAccessToken(accessPayload);
    const refreshToken = this.signRefreshToken(refreshPayload);

    const refreshTokenHash = createHash('sha256').update(refreshToken).digest('hex');
    await this.userModel.findByIdAndUpdate(user._id, { refreshTokenHash });

    this.logger.log(`User logged in: ${user.userId} (${user.role})`);
    this.activityLogService.track(user.userId, user.role, 'auth', ActivityAction.LOGIN).catch(() => {});

    return {
      accessToken,
      refreshToken,
      user: {
        id: user._id,
        userId: user.userId,
        role: user.role,
        facilityId: user.facilityId,
        entityId: user.entityId,
      },
    };
  }

  async refreshTokens(userId: string, rawRefreshToken: string) {
    const user = await this.usersService.findByUserId(userId);
    if (!user || !user.refreshTokenHash) {
      throw new UnauthorizedException('Session expired. Please log in again.');
    }

    const tokenHash = createHash('sha256').update(rawRefreshToken).digest('hex');
    if (tokenHash !== user.refreshTokenHash) {
      await this.userModel.findByIdAndUpdate(user._id, { refreshTokenHash: null });
      throw new UnauthorizedException('Refresh token reuse detected. All sessions invalidated.');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Account is deactivated.');
    }

    const accessPayload = this.buildAccessPayload(user);
    const refreshPayload = { sub: user._id.toString(), userId: user.userId, tokenVersion: 1 };

    const newAccessToken = this.signAccessToken(accessPayload);
    const newRefreshToken = this.signRefreshToken(refreshPayload);
    const newRefreshTokenHash = createHash('sha256').update(newRefreshToken).digest('hex');

    await this.userModel.findByIdAndUpdate(user._id, { refreshTokenHash: newRefreshTokenHash });

    return { accessToken: newAccessToken, refreshToken: newRefreshToken };
  }

  async logout(userId: string, userRole?: string): Promise<void> {
    await this.userModel.findOneAndUpdate({ userId }, { refreshTokenHash: null });
    this.logger.log(`User logged out: ${userId}`);
    if (userRole) {
      this.activityLogService.track(userId, userRole, 'auth', ActivityAction.LOGOUT).catch(() => {});
    }
  }

  async getMe(userId: string) {
    const user = await this.usersService.findByUserId(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Session invalid');
    }
    return {
      id: user._id,
      userId: user.userId,
      role: user.role,
      facilityId: user.facilityId,
      entityId: user.entityId,
    };
  }
}
