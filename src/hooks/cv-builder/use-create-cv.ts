import { useMutation, useQueryClient } from '@tanstack/react-query';

import { createCv } from './api/cv-builder-api';
import { DEFAULT_TEMPLATE_ID } from './default-cv';
import { cvBuilderKeys } from './keys';

export function useCreateCv() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (templateId?: string) =>
      createCv(templateId || DEFAULT_TEMPLATE_ID),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cvBuilderKeys.myCvs() });
    },
  });
}
