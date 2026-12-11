import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { AuthGuard, Identity, User } from '../../auth';

import {
  CloneSharedCvRequestDto,
  CVResponseDto,
  SharePreviewResponseDto,
} from '../dtos';
import { CvService } from '../services/cv.service';

@Controller('cv-builder/shares')
export class CvShareController {
  constructor(private readonly cvService: CvService) {}

  @Get(':token')
  async getSharedPreview(
    @Param('token') token: string,
  ): Promise<SharePreviewResponseDto> {
    const preview = await this.cvService.getSharedPreview(token);
    return plainToInstance(SharePreviewResponseDto, preview, {
      excludeExtraneousValues: true,
    });
  }

  @UseGuards(AuthGuard)
  @Post(':token/clone')
  async cloneSharedCv(
    @Param('token') token: string,
    @User() user: Identity,
    @Body() body: CloneSharedCvRequestDto,
  ): Promise<CVResponseDto> {
    const cloned = await this.cvService.cloneSharedCv(
      token,
      user.userId,
      body?.title,
    );
    return plainToInstance(CVResponseDto, cloned, {
      excludeExtraneousValues: true,
    });
  }
}
