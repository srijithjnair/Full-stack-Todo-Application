import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions/all-exceptions.filter';
import { MyLoggerService } from './common/logger/my-logger.service';
import cookieParser =  require('cookie-parser');
import { ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
const express = require('express');

const REQUIRED_ENV_VARS = [
  'JWT_SECRET', 'JWT_ISSUER', 'JWT_AUDIENCE', 'FRONTEND_ORIGIN', 
  'DATABASE_URL', 'GOOGLE_CLIENT_ID', 
  'GOOGLE_CLIENT_SECRET', 'GOOGLE_CALLBACK_URL',
] as const;

async function bootstrap() {
  const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN?.replace(/\/$/, '');
  
  for (const key of REQUIRED_ENV_VARS) {
    if (!process.env[key]) {
      throw new Error(`${key} environment variable is required but was not set.`);
    }
  }

  if (process.env.NODE_ENV === 'production' && !process.env.GOOGLE_CALLBACK_URL!.startsWith('https://') && !process.env.GOOGLE_CALLBACK_URL!.includes('localhost')) {
    throw new Error('GOOGLE_CALLBACK_URL must use https:// in production.');
  }
  
  const app = await NestFactory.create(AppModule, {
    logger: new MyLoggerService(),
  });
  app.use(helmet());
  app.enableShutdownHooks();
  app.use(cookieParser());
  app.enableCors({
    origin: FRONTEND_ORIGIN, // your frontend's actual origin
    credentials: true,
  });
  app.getHttpAdapter().getInstance().set('trust proxy', 1);
  app.setGlobalPrefix('api');
  app.useGlobalFilters(new AllExceptionsFilter());
  app.use(express.json({ limit: '10kb' }));
  app.useGlobalPipes(
    new ValidationPipe({ 
      whitelist: true, //strips the unknown properties
      forbidNonWhitelisted: true, //adv 
      transform: true, //more predictable DTO behavior
    }),
  );
  await app.listen(process.env.PORT ?? 3000);
}

bootstrap();