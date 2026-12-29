import {
  UseGuards,
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Delete,
  Param,
  Put,
  Query,
  Optional,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { plainToInstance } from 'class-transformer';
import { Types } from 'mongoose';
import { AuthGuard, Identity, User } from '../../auth';
import { ObjectIdTransformPipe } from '../../object-id.pipe';

import {
  CreateCvVersionDto,
  CVCreateRequestDto,
  CVResponseDto,
  CVUpdateRequestDto,
  CvVersionResponseDto,
  ListQueryDto,
  type PaginatedResponseDto,
  ThumbnailDownloadUrlResponseDto,
  ThumbnailUploadRequestDto,
  ThumbnailUploadUrlResponseDto,
} from '../dtos';
import {
  CvImportService,
  MAX_IMPORT_FILE_BYTES,
  type CvImportResponse,
} from '../import';
import { CvVersionService } from '../services/cv-version.service';
import { CvService } from '../services/cv.service';

@UseGuards(AuthGuard)
@Controller('cv-builder/cvs')
export class CvController {
  constructor(
    private readonly cvService: CvService,
    @Optional() private readonly cvImportService?: CvImportService,
    @Optional() private readonly cvVersionService?: CvVersionService,
  ) {}

  private requireVersionService(): CvVersionService {
    if (!this.cvVersionService) {
      throw new Error('CvVersionService is not configured.');
    }
    return this.cvVersionService;
  }

  @Get('me')
  async getAllUserCvs(
    @User() user: Identity,
    @Query() query: ListQueryDto,
  ): Promise<PaginatedResponseDto<CVResponseDto>> {
    const result = await this.cvService.getAllUserCvs(
      user.userId,
      query.page,
      query.pageSize,
      query.q,
    );

    return {
      ...result,
      items: result.items.map((cv) =>
        plainToInstance(CVResponseDto, cv, {
          excludeExtraneousValues: true,
        }),
      ),
    };
  }

  @Get(':id')
  async getCvById(
    @Param('id', ObjectIdTransformPipe) cvId: Types.ObjectId,
    @User() user: Identity,
  ): Promise<CVResponseDto> {
    const cv = await this.cvService.getCvById(cvId, user.userId);

    return plainToInstance(CVResponseDto, cv, {
      excludeExtraneousValues: true,
    });
  }

  @Post()
  async createCv(@Body() cvData: CVCreateRequestDto, @User() user: Identity): Promise<CVResponseDto> {
    const newCv = await this.cvService.createCv({ ...cvData, userId: user.userId });

    return plainToInstance(CVResponseDto, newCv, {
      excludeExtraneousValues: true,
    });
  }

  @Post('import')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_IMPORT_FILE_BYTES },
    }),
  )
  async importCv(
    @UploadedFile() file: Express.Multer.File,
    @Body('templateId') templateId: string | undefined,
    @User() user: Identity,
  ): Promise<CvImportResponse<CVResponseDto>> {
    if (!this.cvImportService) {
      throw new Error('CvImportService is not configured.');
    }

    const result = await this.cvImportService.importCvFromFile(
      file,
      user.userId,
      templateId,
    );

    return {
      cv: plainToInstance(CVResponseDto, result.cv, {
        excludeExtraneousValues: true,
      }),
      importMeta: result.importMeta,
    };
  }

  @Put(':id/thumbnail/upload-url')
  async createThumbnailUploadUrl(
    @Param('id', ObjectIdTransformPipe) cvId: Types.ObjectId,
    @User() user: Identity,
    @Body() body: ThumbnailUploadRequestDto,
  ): Promise<ThumbnailUploadUrlResponseDto> {
    const result = await this.cvService.createThumbnailUploadUrl(cvId, user.userId, body.contentType);
    return plainToInstance(ThumbnailUploadUrlResponseDto, result, { excludeExtraneousValues: true });
  }

  @Post(':id/thumbnail/confirm')
  async confirmThumbnailUpload(
    @Param('id', ObjectIdTransformPipe) cvId: Types.ObjectId,
    @User() user: Identity,
  ): Promise<CVResponseDto> {
    const cv = await this.cvService.confirmThumbnailUpload(cvId, user.userId);
    return plainToInstance(CVResponseDto, cv, { excludeExtraneousValues: true });
  }

  @Get(':id/thumbnail/download-url')
  async getThumbnailDownloadUrl(
    @Param('id', ObjectIdTransformPipe) cvId: Types.ObjectId,
    @User() user: Identity,
  ): Promise<ThumbnailDownloadUrlResponseDto> {
    const result = await this.cvService.getThumbnailDownloadUrl(cvId, user.userId);
    return plainToInstance(ThumbnailDownloadUrlResponseDto, result, { excludeExtraneousValues: true });
  }

  @Delete(':id/thumbnail')
  async deleteThumbnail(
    @Param('id', ObjectIdTransformPipe) cvId: Types.ObjectId,
    @User() user: Identity,
  ): Promise<void> {
    await this.cvService.deleteThumbnail(cvId, user.userId);
  }

  @Put(':id/photo/upload-url')
  async createPhotoUploadUrl(
    @Param('id', ObjectIdTransformPipe) cvId: Types.ObjectId,
    @User() user: Identity,
    @Body() body: ThumbnailUploadRequestDto,
  ): Promise<ThumbnailUploadUrlResponseDto> {
    const result = await this.cvService.createPhotoUploadUrl(cvId, user.userId, body.contentType);
    return plainToInstance(ThumbnailUploadUrlResponseDto, result, { excludeExtraneousValues: true });
  }

  @Post(':id/photo/confirm')
  async confirmPhotoUpload(
    @Param('id', ObjectIdTransformPipe) cvId: Types.ObjectId,
    @User() user: Identity,
  ): Promise<CVResponseDto> {
    const cv = await this.cvService.confirmPhotoUpload(cvId, user.userId);
    return plainToInstance(CVResponseDto, cv, { excludeExtraneousValues: true });
  }

  @Get(':id/photo/download-url')
  async getPhotoDownloadUrl(
    @Param('id', ObjectIdTransformPipe) cvId: Types.ObjectId,
    @User() user: Identity,
  ): Promise<ThumbnailDownloadUrlResponseDto> {
    const result = await this.cvService.getPhotoDownloadUrl(cvId, user.userId);
    return plainToInstance(ThumbnailDownloadUrlResponseDto, result, { excludeExtraneousValues: true });
  }

  @Delete(':id/photo')
  async deletePhoto(
    @Param('id', ObjectIdTransformPipe) cvId: Types.ObjectId,
    @User() user: Identity,
  ): Promise<void> {
    await this.cvService.deletePhoto(cvId, user.userId);
  }

  @Post(':id/duplicate')
  async duplicateCvById(
    @Param('id', ObjectIdTransformPipe) cvId: Types.ObjectId,
    @User() user: Identity,
  ): Promise<CVResponseDto> {
    const duplicatedCv = await this.cvService.duplicateCvById(cvId, user.userId);
    return plainToInstance(CVResponseDto, duplicatedCv, {
      excludeExtraneousValues: true,
    });
  }

  @Get(':id/versions')
  async listVersions(
    @Param('id', ObjectIdTransformPipe) cvId: Types.ObjectId,
    @User() user: Identity,
  ): Promise<CvVersionResponseDto[]> {
    const versions = await this.requireVersionService().listVersions(cvId, user.userId);
    return versions.map((version) =>
      plainToInstance(CvVersionResponseDto, version, {
        excludeExtraneousValues: true,
      }),
    );
  }

  @Post(':id/versions')
  async createVersion(
    @Param('id', ObjectIdTransformPipe) cvId: Types.ObjectId,
    @Body() body: CreateCvVersionDto,
    @User() user: Identity,
  ): Promise<CvVersionResponseDto> {
    const version = await this.requireVersionService().createVersion(cvId, user.userId, {
      label: body?.label,
      source: body?.source,
    });
    return plainToInstance(CvVersionResponseDto, version, {
      excludeExtraneousValues: true,
    });
  }

  @Post(':id/versions/:versionId/restore')
  async restoreVersion(
    @Param('id', ObjectIdTransformPipe) cvId: Types.ObjectId,
    @Param('versionId', ObjectIdTransformPipe) versionId: Types.ObjectId,
    @User() user: Identity,
  ): Promise<CVResponseDto> {
    const restored = await this.requireVersionService().restoreVersion(
      cvId,
      versionId,
      user.userId,
    );
    return plainToInstance(CVResponseDto, restored, {
      excludeExtraneousValues: true,
    });
  }

  @Delete(':id/versions/:versionId')
  async deleteVersion(
    @Param('id', ObjectIdTransformPipe) cvId: Types.ObjectId,
    @Param('versionId', ObjectIdTransformPipe) versionId: Types.ObjectId,
    @User() user: Identity,
  ): Promise<void> {
    await this.requireVersionService().deleteVersion(cvId, versionId, user.userId);
  }

  @Patch(':id')
  async updateCvById(
    @Param('id', ObjectIdTransformPipe) cvId: Types.ObjectId,
    @Body() updateData: CVUpdateRequestDto,
    @User() user: Identity,
  ): Promise<CVResponseDto> {
    if (this.cvVersionService) {
      await this.cvVersionService.maybeCreateAutoSnapshot(cvId, user.userId).catch(() => undefined);
    }
    const updatedCv = await this.cvService.updateCvById(cvId, user.userId, updateData);
    return plainToInstance(CVResponseDto, updatedCv, {
      excludeExtraneousValues: true,
    });
  }

  @Delete(':id')
  async deleteCvById(
    @Param('id', ObjectIdTransformPipe) cvId: Types.ObjectId,
    @User() user: Identity,
  ): Promise<void> {
    await this.cvService.deleteCvById(cvId, user.userId);
  }
}
