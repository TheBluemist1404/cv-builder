import 'reflect-metadata';
import { Module, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import { raw } from 'express';
import { AiModule } from './ai';
import { AuthModule } from './auth.module';
import { CvBuilderModule } from './cv-builder/cv-builder.module';
import { mongoUri } from './database';

@Module({ imports: [AuthModule, MongooseModule.forRoot(mongoUri), AiModule, CvBuilderModule] })
class AppModule {}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('v1');
  app.use('/v1/local-thumbnails', raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '5mb' }));
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  await app.listen(Number(process.env.PORT || 3101), '127.0.0.1');
}
void bootstrap();
