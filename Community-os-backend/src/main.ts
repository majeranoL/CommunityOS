import 'dotenv/config';
import * as Sentry from '@sentry/node';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import express from 'express';
import { PrismaService } from './prisma/prisma.service';
import { AppModule } from './app.module';
import { validateEnv } from './config/env';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';
import { requestLogger } from './common/middleware/request-logger.middleware';
import { JsonLogger } from './common/logging/json.logger';

async function bootstrap() {
  validateEnv();

  if (process.env.SENTRY_DSN) {
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.NODE_ENV ?? 'development',
      tracesSampleRate: 0.1,
    });
  }

  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.useLogger(new JsonLogger());

  // Enable JSON/urlencoded body parsing while preserving the raw request body
  // so gateway webhooks can verify signatures against the exact bytes sent.
  app.use(
    express.json({
      verify: (req, _res, buf) => {
        (req as { rawBody?: Buffer }).rawBody = buf;
      },
    }),
  );
  app.use(express.urlencoded({ extended: true }));

  app.use(requestLogger);
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.use(helmet());

  app.enableCors({
    origin: (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    credentials: true,
  });

  app.useGlobalFilters(new PrismaExceptionFilter());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('CommunityOS API')
    .setDescription('Community Management System API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT ?? 3000;
  // Never expose a multi-HOA database through a single-association install.
  const count = await app.get(PrismaService).community.count();
  if (count > 1) {
    await app.close();
    throw new Error(
      'Multiple HOA records detected. Restore each HOA into a separate database before starting CommunityOS.',
    );
  }

  await app.listen(port);

  console.log(`🚀 Server running at http://localhost:${port}`);
  console.log(`📘 Swagger available at http://localhost:${port}/api/docs`);
}

void bootstrap();
