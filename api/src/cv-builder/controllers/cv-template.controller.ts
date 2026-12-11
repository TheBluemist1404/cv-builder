import { UseGuards, Body, Param, Controller, Get, Post, Patch, Delete, Put, Query } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { Types } from 'mongoose';
import { AuthGuard, BlockIfNotManager, Identity, User } from '../../auth';
import { ObjectIdTransformPipe } from '../../object-id.pipe';

import {
  BatchCvTemplateRequestDto,
  CvTemplateRequestDto,
  CvTemplateResponseDto,
  ListQueryDto,
  type PaginatedResponseDto,
  ThumbnailDownloadUrlResponseDto,
  ThumbnailUploadRequestDto,
  ThumbnailUploadUrlResponseDto,
  UpdateCvTemplateRequestDto,
} from '../dtos';
import { CvTemplateService } from '../services/cv-template.service';

@UseGuards(AuthGuard)
@Controller('cv-builder/cv-templates')
export class CvTemplateController {
  constructor(private cvTemplateService: CvTemplateService) {}

  @Get()
  async getAllTemplates(
    @Query() query: ListQueryDto,
  ): Promise<PaginatedResponseDto<CvTemplateResponseDto>> {
    const result = await this.cvTemplateService.getAllTemplates(
      query.page,
      query.pageSize,
      { q: query.q, tag: query.tag },
    );
    return {
      ...result,
      items: result.items.map((template) =>
        plainToInstance(CvTemplateResponseDto, template, {
          excludeExtraneousValues: true,
        }),
      ),
    };
  }

  @Get('saved')
  async getSavedTemplatesByUserId(
    @User() user: Identity,
    @Query() query: ListQueryDto,
  ): Promise<PaginatedResponseDto<CvTemplateResponseDto>> {
    const result = await this.cvTemplateService.getSavedTemplatesByUserId(
      user.userId,
      query.page,
      query.pageSize,
    );
    return {
      ...result,
      items: result.items.map((template) =>
        plainToInstance(CvTemplateResponseDto, template, {
          excludeExtraneousValues: true,
        }),
      ),
    };
  }

  @Get(':id')
  async getCvTemplate(@Param('id', ObjectIdTransformPipe) templateId: Types.ObjectId): Promise<CvTemplateResponseDto> {
    const template = await this.cvTemplateService.getTemplateById(templateId);

    return plainToInstance(CvTemplateResponseDto, template, {
      excludeExtraneousValues: true,
    });
  }

  @Post()
  @BlockIfNotManager(true)
  async createCvTemplate(@Body() body: CvTemplateRequestDto): Promise<CvTemplateResponseDto> {
    const template = await this.cvTemplateService.createTemplate(body);
    return plainToInstance(CvTemplateResponseDto, template, {
      excludeExtraneousValues: true,
    });
  }

  @Post('batch')
  @BlockIfNotManager(true)
  async createCvTemplates(@Body() body: BatchCvTemplateRequestDto): Promise<CvTemplateResponseDto[]> {
    const templates = await this.cvTemplateService.createTemplates(body.templates);
    return plainToInstance(CvTemplateResponseDto, templates, {
      excludeExtraneousValues: true,
    });
  }

  @Post('saved/:id')
  async saveTemplate(
    @Param('id', ObjectIdTransformPipe) templateId: Types.ObjectId,
    @User() user: Identity,
  ): Promise<CvTemplateResponseDto> {
    const template = await this.cvTemplateService.saveTemplateByUserId(templateId, user.userId);
    return plainToInstance(CvTemplateResponseDto, template, {
      excludeExtraneousValues: true,
    });
  }

  @Put(':id/thumbnail/upload-url')
  @BlockIfNotManager(true)
  async createThumbnailUploadUrl(
    @Param('id', ObjectIdTransformPipe) templateId: Types.ObjectId,
    @Body() body: ThumbnailUploadRequestDto,
  ): Promise<ThumbnailUploadUrlResponseDto> {
    const result = await this.cvTemplateService.createThumbnailUploadUrl(templateId, body.contentType);
    return plainToInstance(ThumbnailUploadUrlResponseDto, result, { excludeExtraneousValues: true });
  }

  @Post(':id/thumbnail/confirm')
  @BlockIfNotManager(true)
  async confirmThumbnailUpload(
    @Param('id', ObjectIdTransformPipe) templateId: Types.ObjectId,
  ): Promise<CvTemplateResponseDto> {
    const template = await this.cvTemplateService.confirmThumbnailUpload(templateId);
    return plainToInstance(CvTemplateResponseDto, template, {
      excludeExtraneousValues: true,
    });
  }

  @Get(':id/thumbnail/download-url')
  async getThumbnailDownloadUrl(
    @Param('id', ObjectIdTransformPipe) templateId: Types.ObjectId,
  ): Promise<ThumbnailDownloadUrlResponseDto> {
    const result = await this.cvTemplateService.getThumbnailDownloadUrl(templateId);
    return plainToInstance(ThumbnailDownloadUrlResponseDto, result, { excludeExtraneousValues: true });
  }

  @Delete(':id/thumbnail')
  @BlockIfNotManager(true)
  async deleteThumbnail(@Param('id', ObjectIdTransformPipe) templateId: Types.ObjectId): Promise<void> {
    await this.cvTemplateService.deleteThumbnail(templateId);
  }

  @Patch(':id')
  @BlockIfNotManager(true)
  async updateTemplate(
    @Param('id', ObjectIdTransformPipe) templateId: Types.ObjectId,
    @Body() updateTemplate: UpdateCvTemplateRequestDto,
  ): Promise<CvTemplateResponseDto> {
    const template = await this.cvTemplateService.updateTemplateById(templateId, updateTemplate);
    return plainToInstance(CvTemplateResponseDto, template, {
      excludeExtraneousValues: true,
    });
  }

  @Delete(':id')
  @BlockIfNotManager(true)
  async removeTemplate(@Param('id', ObjectIdTransformPipe) templateId: Types.ObjectId): Promise<void> {
    await this.cvTemplateService.removeTemplateById(templateId);
  }

  @Delete('saved/:id')
  async removeSavedTemplate(
    @Param('id', ObjectIdTransformPipe) templateId: Types.ObjectId,
    @User() user: Identity,
  ): Promise<CvTemplateResponseDto> {
    const template = await this.cvTemplateService.removeSavedTemplateByUserId(templateId, user.userId);
    return plainToInstance(CvTemplateResponseDto, template, {
      excludeExtraneousValues: true,
    });
  }
}
