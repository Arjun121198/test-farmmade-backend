import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ActivityInterceptor } from './common/interceptors/activity.interceptor.js';
import { WinstonModule } from 'nest-winston';
import { format, transports } from 'winston';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { FacilitiesModule } from './facilities/facilities.module.js';
import { FarmsModule } from './farms/farms.module.js';
import { CustomersModule } from './customers/customers.module.js';
import { CustomerOrdersModule } from './customer-orders/customer-orders.module.js';
import { InwardModule } from './inward/inward.module.js';
import { GradeInModule } from './grade-in/grade-in.module.js';
import { GradeOutModule } from './grade-out/grade-out.module.js';
import { PackingModule } from './packing/packing.module.js';
import { TraceabilityModule } from './traceability/traceability.module.js';
import { FarmShipmentModule } from './farm-shipment/farm-shipment.module.js';
import { FlocksModule } from './flocks/flocks.module.js';
import { SeedModule } from './seed/seed.module.js';
import { OrderShipmentsModule } from './order-shipments/order-shipments.module.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { ProductMasterModule } from './product-master/product-master.module.js';
import { ActivityLogModule } from './activity-log/activity-log.module.js';
import { HealthModule } from './health/health.module.js';
import { envValidationSchema } from './config/env.validation.js';

@Module({
  imports: [
    // Configuration with Joi validation
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      validationSchema: envValidationSchema,
      validationOptions: {
        allowUnknown: true,
        abortEarly: false,
      },
    }),

    // Winston structured logging
    WinstonModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const nodeEnv = config.get<string>('NODE_ENV', 'development');
        const isProduction = nodeEnv === 'production';
        return {
          level: isProduction ? 'info' : 'debug',
          format: format.combine(
            format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
            format.errors({ stack: true }),
            isProduction
              ? format.json()
              : format.combine(format.colorize(), format.simple()),
          ),
          transports: [
            new transports.Console(),
            ...(isProduction
              ? [
                  new transports.File({ filename: 'logs/error.log', level: 'error', maxsize: 10485760, maxFiles: 5 }),
                  new transports.File({ filename: 'logs/combined.log', maxsize: 20971520, maxFiles: 10 }),
                ]
              : []),
          ],
        };
      },
    }),

    // MongoDB Connection with optimized pool
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        uri: configService.get<string>('MONGODB_URI'),
        maxPoolSize: 20,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      }),
    }),

    // Rate Limiting (global throttle)
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [
          {
            name: 'global',
            ttl: 60000,
            limit: config.get<number>('THROTTLE_LIMIT', 200),
          },
        ],
      }),
    }),

    // Health checks
    HealthModule,

    // Feature Modules
    AuthModule,
    UsersModule,
    FacilitiesModule,
    FarmsModule,
    CustomersModule,
    CustomerOrdersModule,
    OrderShipmentsModule,

    // Role Account Modules
    InwardModule,
    GradeInModule,
    GradeOutModule,
    PackingModule,

    // Traceability
    TraceabilityModule,

    // Farm Operations
    FarmShipmentModule,
    FlocksModule,

    // Product Management
    ProductMasterModule,

    // Activity / Audit Logging
    ActivityLogModule,

    // Dashboard (cross-module aggregation)
    DashboardModule,

    // Seed Module (creates super admin on startup)
    SeedModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Apply global rate limiting guard
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    // Track all @TrackActivity-decorated handler successes
    {
      provide: APP_INTERCEPTOR,
      useClass: ActivityInterceptor,
    },
  ],
})
export class AppModule {}
