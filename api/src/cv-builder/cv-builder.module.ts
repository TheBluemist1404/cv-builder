import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AiModule } from '../ai';
import { StorageModule } from '../storage.module';
import {
  CVCollectionName,
  CVTemplateCollectionName,
  CVVersionCollectionName,
} from '../constants';

import { CvController } from './controllers/cv-controller';
import { CvTemplateController } from './controllers/cv-template.controller';
import { CVTemplateSchema } from './schemas/cv-template.schema';
import { CVVersionSchema } from './schemas/cv-version.schema';
import { CVSchema } from './schemas/cv.schema';
import { CvTemplateService } from './services/cv-template.service';
import { CvVersionService } from './services/cv-version.service';
import { CvService } from './services/cv.service';
import {
  CvImportService,
  DocumentTextExtractor,
  HeuristicCvParser,
  OllamaCvRefiner,
} from './import';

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
      {
        name: CVVersionCollectionName,
        schema: CVVersionSchema,
      },
    ]),
    StorageModule,
    AiModule,
  ],
  controllers: [CvTemplateController, CvController],
  providers: [
    CvTemplateService,
    CvService,
    CvVersionService,
    DocumentTextExtractor,
    HeuristicCvParser,
    OllamaCvRefiner,
    CvImportService,
  ],
})
export class CvBuilderModule {}
