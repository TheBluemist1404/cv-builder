import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AppSettingCollectionName } from '../constants';
import { AppSettingSchema } from './ai-config.schema';
import { AiAssistantService } from './ai-assistant.service';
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
  providers: [AiRuntimeService, AiAssistantService],
  exports: [AiRuntimeService, AiAssistantService],
})
export class AiModule {}
