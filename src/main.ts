import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';

import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  const cfg = app.get(ConfigService);
  const port = cfg.get<number>('port');
  const apiPrefix = cfg.get<string>('apiPrefix');
  const isProd = cfg.get<string>('nodeEnv') === 'production';

  // ── Security headers ──────────────────────────────────────────────
  app.use(helmet());

  // ── CORS ──────────────────────────────────────────────────────────
  const allowedOrigins = isProd
    ? (process.env.ALLOWED_ORIGINS ?? '').split(',').map((o) => o.trim())
    : '*';

  app.enableCors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });

  // ── Global prefix ─────────────────────────────────────────────────
  app.setGlobalPrefix(apiPrefix);

  // ── Global validation pipe ────────────────────────────────────────
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,           // strip unknown properties
      forbidNonWhitelisted: true, // reject unknown properties with 400
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );

  // ── Swagger (disabled in production) ──────────────────────────────
  if (!isProd) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Task Management API')
      .setDescription(
        'REST API for task management — JWT auth, rate limiting, PostgreSQL, Redis',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .addTag('auth', 'Authentication')
      .addTag('tasks', 'Task CRUD')
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup(`${apiPrefix}/docs`, app, document, {
      swaggerOptions: { persistAuthorization: true },
    });
  }

  await app.listen(port);
  console.log(`\n🚀  API running at http://localhost:${port}/${apiPrefix}`);
  if (!isProd) {
    console.log(`📖  Swagger at   http://localhost:${port}/${apiPrefix}/docs\n`);
  }
}

bootstrap();
