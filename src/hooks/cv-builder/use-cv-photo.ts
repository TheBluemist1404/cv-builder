import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';

import type { CvType } from '@/types/cv-builder';

import {
  confirmCvPhotoUpload,
  createCvPhotoUploadUrl,
  deleteCvPhoto,
  getCvPhotoDownloadUrl,
  uploadCvPhoto,
} from './api/cv-builder-api';
import { cvBuilderKeys } from './keys';

const PHOTO_STALE_TIME_MS = 240_000;
const PHOTO_GC_TIME_MS = 270_000;

export function useGetCvPhoto(cvId: string, photoKey?: string) {
  return useQuery({
    queryKey: cvBuilderKeys.cvPhoto(cvId),
    queryFn: () => getCvPhotoDownloadUrl(cvId),
    enabled: Boolean(cvId && photoKey),
    staleTime: PHOTO_STALE_TIME_MS,
    gcTime: PHOTO_GC_TIME_MS,
    retry: (failureCount, error) =>
      !(axios.isAxiosError(error) && error.response?.status === 404) &&
      failureCount < 2,
  });
}

export function useUploadCvPhoto() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ cvId, photo }: { cvId: string; photo: Blob }) => {
      const uploadUrl = await createCvPhotoUploadUrl(cvId, photo.type);
      await uploadCvPhoto(uploadUrl, photo);
      return confirmCvPhotoUpload(cvId);
    },
    onSuccess: (updated, { cvId }) => {
      queryClient.setQueryData<CvType>(cvBuilderKeys.cv(cvId), (old) =>
        old ? { ...old, photoKey: updated.photoKey } : updated,
      );
      queryClient.invalidateQueries({
        queryKey: cvBuilderKeys.cvPhoto(cvId),
      });
      queryClient.invalidateQueries({
        queryKey: cvBuilderKeys.myCvs(),
      });
    },
  });
}

export function useDeleteCvPhoto() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (cvId: string) => deleteCvPhoto(cvId),
    onSuccess: (_, cvId) => {
      queryClient.setQueryData<CvType>(cvBuilderKeys.cv(cvId), (old) =>
        old ? { ...old, photoKey: undefined } : old,
      );
      queryClient.removeQueries({
        queryKey: cvBuilderKeys.cvPhoto(cvId),
      });
      queryClient.invalidateQueries({
        queryKey: cvBuilderKeys.myCvs(),
      });
    },
  });
}
