import axios from 'axios';

import type {
  AiConfig,
  AiImproveTextRequest,
  AiImproveTextResponse,
  AiProviderId,
  AiStudioStateResponse,
  AiTestRequest,
  AiTestResponse,
} from '@/types/cv-builder';

export const AI_STUDIO_API_PREFIX = '/v1/cv-builder/ai';

const aiStudioApi = axios.create();

export async function getAiStudioState(
  ollamaUrl?: string,
): Promise<AiStudioStateResponse> {
  const trimmedUrl = ollamaUrl?.trim();
  const response = await aiStudioApi.get<AiStudioStateResponse>(
    `${AI_STUDIO_API_PREFIX}/config`,
    {
      params: trimmedUrl ? { ollamaUrl: trimmedUrl } : undefined,
    },
  );
  return response.data;
}

export async function updateAiConfig(
  payload: Partial<AiConfig>,
): Promise<AiStudioStateResponse> {
  const response = await aiStudioApi.patch<AiStudioStateResponse>(
    `${AI_STUDIO_API_PREFIX}/config`,
    payload,
  );
  return response.data;
}

export async function testAiConnection(
  payload: AiTestRequest,
): Promise<AiTestResponse> {
  const response = await aiStudioApi.post<AiTestResponse>(
    `${AI_STUDIO_API_PREFIX}/test`,
    payload,
    { timeout: 40_000 },
  );
  return response.data;
}

export async function refreshAiProviders(payload?: {
  provider?: AiProviderId;
  ollamaUrl?: string;
}): Promise<AiStudioStateResponse> {
  const response = await aiStudioApi.post<AiStudioStateResponse>(
    `${AI_STUDIO_API_PREFIX}/refresh`,
    payload ?? {},
  );
  return response.data;
}

export async function improveCvText(
  payload: AiImproveTextRequest,
): Promise<AiImproveTextResponse> {
  const response = await aiStudioApi.post<AiImproveTextResponse>(
    `${AI_STUDIO_API_PREFIX}/improve-text`,
    payload,
    { timeout: 120_000 },
  );
  return response.data;
}
