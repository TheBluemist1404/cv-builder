import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { StorageModule } from '../storage.module';
import { CVCollectionName, CVTemplateCollectionName } from '../constants';

import { CvController } from './controllers/cv-controller';
import { CvShareController } from './controllers/cv-share.controller';
import { CvTemplateController } from './controllers/cv-template.controller';
import { CVTemplateSchema } from './schemas/cv-template.schema';
import { CVSchema } from './schemas/cv.schema';
import { CvTemplateService } from './services/cv-template.service';
import { CvService } from './services/cv.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: CVTemplateCollectionName,
        schema: CVTemplateSchema,
      },
      {
        name: CVCollectionName,
        schema: CVSchema,
      },
    ]),
    StorageModule,
  ],
  controllers: [CvTemplateController, CvController, CvShareController],
  providers: [CvTemplateService, CvService],
})
export class CvBuilderModule {}
