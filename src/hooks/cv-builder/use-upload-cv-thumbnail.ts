import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  confirmCvThumbnailUpload,
  createCvThumbnailUploadUrl,
  uploadCvThumbnail,
} from './api/cv-builder-api';
import { cvBuilderKeys } from './keys';

type UploadCvThumbnailVariables = {
  cvId: string;
  thumbnail: Blob;
};

export function useUploadCvThumbnail() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ cvId, thumbnail }: UploadCvThumbnailVariables) => {
      const uploadUrl = await createCvThumbnailUploadUrl(cvId, thumbnail.type);
      await uploadCvThumbnail(uploadUrl, thumbnail);
      return confirmCvThumbnailUpload(cvId);
    },
    onSuccess: (_, { cvId }) => {
      queryClient.invalidateQueries({
        queryKey: cvBuilderKeys.cvThumbnail(cvId),
      });
      queryClient.invalidateQueries({
        queryKey: cvBuilderKeys.cv(cvId),
      });
      queryClient.invalidateQueries({
        queryKey: cvBuilderKeys.myCvs(),
      });
    },
  });
}
