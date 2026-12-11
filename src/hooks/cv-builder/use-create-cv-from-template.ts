import { useMutation, useQueryClient } from '@tanstack/react-query';

import { createCv } from './api/cv-builder-api';
import { cvBuilderKeys } from './keys';

export function useCreateCvFromTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (templateId: string) => createCv(templateId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cvBuilderKeys.myCvs() });
    },
  });
}
