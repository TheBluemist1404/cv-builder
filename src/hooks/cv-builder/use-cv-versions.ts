import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { CvVersionSource } from '@/types/cv-builder';

import {
  createCvVersion,
  deleteCvVersion,
  getCvVersions,
  restoreCvVersion,
} from './api/cv-builder-api';
import { cvBuilderKeys } from './keys';

export function useGetCvVersions(cvId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: cvBuilderKeys.cvVersions(cvId ?? ''),
    queryFn: () => getCvVersions(cvId!),
    enabled: Boolean(cvId) && enabled,
  });
}

export function useCreateCvVersion() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      cvId,
      label,
      source,
    }: {
      cvId: string;
      label?: string;
      source?: CvVersionSource;
    }) => createCvVersion(cvId, { label, source }),
    onSuccess: (_version, { cvId }) => {
      queryClient.invalidateQueries({
        queryKey: cvBuilderKeys.cvVersions(cvId),
      });
    },
  });
}

export function useRestoreCvVersion() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      cvId,
      versionId,
    }: {
      cvId: string;
      versionId: string;
    }) => restoreCvVersion(cvId, versionId),
    onSuccess: (restoredCv, { cvId }) => {
      queryClient.setQueryData(cvBuilderKeys.cv(cvId), restoredCv);
      queryClient.invalidateQueries({
        queryKey: cvBuilderKeys.cvVersions(cvId),
      });
      queryClient.invalidateQueries({ queryKey: cvBuilderKeys.myCvs() });
    },
  });
}

export function useDeleteCvVersion() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      cvId,
      versionId,
    }: {
      cvId: string;
      versionId: string;
    }) => deleteCvVersion(cvId, versionId),
    onSuccess: (_result, { cvId }) => {
      queryClient.invalidateQueries({
        queryKey: cvBuilderKeys.cvVersions(cvId),
      });
    },
  });
}
