import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import type { AiConfig, AiTestRequest } from '@/types/cv-builder';

import {
  getAiStudioState,
  testAiConnection,
  updateAiConfig,
} from './api/ai-studio-api';
import { cvBuilderKeys } from './keys';

export function useAiStudioState(ollamaUrl?: string) {
  const trimmedUrl = ollamaUrl?.trim();
  return useQuery({
    queryKey: trimmedUrl
      ? ([...cvBuilderKeys.aiStudio(), { ollamaUrl: trimmedUrl }] as const)
      : cvBuilderKeys.aiStudio(),
    queryFn: () => getAiStudioState(trimmedUrl || undefined),
    placeholderData: keepPreviousData,
  });
}

export function useUpdateAiConfig() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: Partial<AiConfig>) => updateAiConfig(payload),
    onSuccess: (data) => {
      if (data && 'config' in data && 'providers' in data) {
        queryClient.setQueryData(cvBuilderKeys.aiStudio(), data);
      }
      queryClient.invalidateQueries({ queryKey: cvBuilderKeys.aiStudio() });
    },
  });
}

export function useTestAiConnection() {
  return useMutation({
    mutationFn: (payload: AiTestRequest) => testAiConnection(payload),
  });
}
