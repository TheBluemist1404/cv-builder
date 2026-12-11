import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { CvType } from '@/types/cv-builder';

import {
  cloneSharedCv,
  enableCvShare,
  getSharedCvPreview,
  revokeCvShare,
} from './api/cv-builder-api';
import { cvBuilderKeys } from './keys';

export function useEnableCvShare() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      cvId,
      regenerate = false,
    }: {
      cvId: string;
      regenerate?: boolean;
    }) => enableCvShare(cvId, regenerate),
    onSuccess: (result, { cvId }) => {
      queryClient.setQueryData<CvType>(cvBuilderKeys.cv(cvId), (old) =>
        old
          ? { ...old, shareToken: result.shareToken, sharedAt: result.sharedAt }
          : old,
      );
      queryClient.invalidateQueries({ queryKey: cvBuilderKeys.myCvs() });
    },
  });
}

export function useRevokeCvShare() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (cvId: string) => revokeCvShare(cvId),
    onSuccess: (_, cvId) => {
      queryClient.setQueryData<CvType>(cvBuilderKeys.cv(cvId), (old) =>
        old ? { ...old, shareToken: undefined, sharedAt: undefined } : old,
      );
      queryClient.invalidateQueries({ queryKey: cvBuilderKeys.myCvs() });
    },
  });
}

export function useSharePreview(token: string) {
  return useQuery({
    queryKey: cvBuilderKeys.sharePreview(token),
    queryFn: () => getSharedCvPreview(token),
    enabled: Boolean(token.trim()),
    retry: false,
  });
}

export function useCloneSharedCv() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ token, title }: { token: string; title?: string }) =>
      cloneSharedCv(token, title),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cvBuilderKeys.myCvs() });
    },
  });
}
