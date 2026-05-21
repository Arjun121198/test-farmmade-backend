import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { GlobalExceptionFilter } from './common/filters/http-exception.filter.js';
import { RequestLoggerInterceptor } from './common/interceptors/request-logger.interceptor.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  const configService = app.get(ConfigService);
  const nodeEnv = configService.get<string>('NODE_ENV', 'development');
  const isProduction = nodeEnv === 'production';

  // Structured logging via Winston
  app.useLogger(app.get(WINSTON_MODULE_NEST_PROVIDER));

  // Security: HTTP headers
  app.use(
    helmet({
      crossOriginEmbedderPolicy: false,
      contentSecurityPolicy: isProduction ? undefined : false,
    }),
  );

  // Gzip compression
  app.use(compression());

  // Cookie parser (required for httpOnly cookie auth)
  app.use(cookieParser());

  // CORS — allow only configured origins with credentials
  const allowedOriginsRaw = configService.get<string>('ALLOWED_ORIGINS', 'http://localhost:4200');
  const allowedOrigins = allowedOriginsRaw.split(',').map((o) => o.trim());
  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS: origin '${origin}' not allowed`));
      }
    },
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
    exposedHeaders: ['X-Request-ID'],
  });

  // Global Validation Pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Global Exception Filter
  app.useGlobalFilters(new GlobalExceptionFilter());

  // Global request logger
  app.useGlobalInterceptors(new RequestLoggerInterceptor());

  // API Prefix + Versioning
  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: (await import('@nestjs/common')).VersioningType.URI,
    defaultVersion: '1',
  });

  // Swagger — disabled in production
  if (!isProduction) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('FarmMade — Egg Traceability Platform')
      .setDescription(
        'API documentation for the Egg Traceability Platform. ' +
        'Tracks eggs from farm to customer through inward, grading, and packing stages.',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .addCookieAuth('access_token')
      .addTag('Authentication')
      .addTag('Users')
      .addTag('Facilities')
      .addTag('Farms')
      .addTag('Customers')
      .addTag('Inward Accounts')
      .addTag('Grade In Accounts')
      .addTag('Grade Out Accounts')
      .addTag('Packing Accounts')
      .addTag('Farm Shipments')
      .addTag('Customer Orders')
      .addTag('Order Shipments')
      .addTag('Product Master')
      .addTag('Activity Log')
      .addTag('Dashboard')
      .addTag('Traceability')
      .addTag('Health')
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    });
  }

  const port = configService.get<number>('PORT', 3000);
  await app.listen(port);

  const logger = app.get(WINSTON_MODULE_NEST_PROVIDER);
  logger.log(`Application running on port ${port} [${nodeEnv}]`, 'Bootstrap');
  if (!isProduction) {
    logger.log(`Swagger docs: http://localhost:${port}/api/docs`, 'Bootstrap');
  }
}

bootstrap();
