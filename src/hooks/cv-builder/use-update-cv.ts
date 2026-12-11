import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { CvType } from '@/types/cv-builder';

import { updateCv } from './api/cv-builder-api';
import { cvBuilderKeys } from './keys';

type UpdateCvVariables = {
  cvId: string;
  data: Partial<CvType>;
};

export function useUpdateCv() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ cvId, data }: UpdateCvVariables) => updateCv(cvId, data),
    onSuccess: (updated) => {
      queryClient.setQueryData(cvBuilderKeys.cv(updated.id), updated);
      queryClient.invalidateQueries({ queryKey: cvBuilderKeys.myCvs() });
    },
  });
}
