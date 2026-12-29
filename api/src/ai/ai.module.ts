import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AppSettingCollectionName } from '../constants';
import { AppSettingSchema } from './ai-config.schema';
import { AiController } from './ai.controller';
import { AiRuntimeService } from './ai-runtime.service';

@Global()
@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: AppSettingCollectionName,
        schema: AppSettingSchema,
      },
    ]),
  ],
  controllers: [AiController],
  providers: [AiRuntimeService],
  exports: [AiRuntimeService],
})
export class AiModule {}
