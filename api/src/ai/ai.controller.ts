import { Body, Controller, Get, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth';
import { AiAssistantService } from './ai-assistant.service';
import { AiRefreshRequestDto, AiImproveTextDto, TestAiConfigDto, UpdateAiConfigDto } from './ai.dto';
import { AiRuntimeService } from './ai-runtime.service';
import type {
  AiImproveTextResponse,
  AiStudioStateResponse,
  AiTestResponse,
} from './ai.types';

@UseGuards(AuthGuard)
@Controller('cv-builder/ai')
export class AiController {
  constructor(
    private readonly aiRuntimeService: AiRuntimeService,
    private readonly aiAssistantService: AiAssistantService,
  ) {}

  @Get('config')
  async getConfig(
    @Query('ollamaUrl') ollamaUrl?: string,
  ): Promise<AiStudioStateResponse> {
    return this.aiRuntimeService.getStudioState(ollamaUrl);
  }

  @Patch('config')
  async updateConfig(
    @Body() body: UpdateAiConfigDto,
  ): Promise<AiStudioStateResponse> {
    await this.aiRuntimeService.updateConfig(body);
    return this.aiRuntimeService.getStudioState();
  }

  @Post('refresh')
  async refreshProviders(
    @Body() body: AiRefreshRequestDto,
  ): Promise<AiStudioStateResponse> {
    return this.aiRuntimeService.refreshProviders(body?.provider, body?.ollamaUrl);
  }

  @Post('test')
  async testConnection(
    @Body() body: TestAiConfigDto,
  ): Promise<AiTestResponse> {
    return this.aiRuntimeService.testConnection(body);
  }

  @Post('improve-text')
  async improveText(
    @Body() body: AiImproveTextDto,
  ): Promise<AiImproveTextResponse> {
    return this.aiAssistantService.improveText(body);
  }
}
