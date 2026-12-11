import 'reflect-metadata';
import { Module, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import { raw } from 'express';
import { AuthModule } from './auth.module';
import { CvBuilderModule } from './cv-builder/cv-builder.module';
import { mongoUri } from './database';
import { HealthController } from './health.controller';

const DEFAULT_CORS_ORIGINS = ['http://127.0.0.1:5173', 'http://localhost:5173'];

function parseCorsOrigins(rawOrigins: string | undefined): string[] {
  const parsed = (rawOrigins ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : DEFAULT_CORS_ORIGINS;
}

@Module({
  imports: [AuthModule, MongooseModule.forRoot(mongoUri), CvBuilderModule],
  controllers: [HealthController],
})
class AppModule {}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('v1');
  app.enableCors({
    origin: parseCorsOrigins(process.env.CORS_ORIGINS),
    credentials: true,
  });
  app.use('/v1/local-thumbnails', raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '5mb' }));
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  await app.listen(Number(process.env.PORT || 3101), process.env.HOST || '0.0.0.0');
}
void bootstrap();
