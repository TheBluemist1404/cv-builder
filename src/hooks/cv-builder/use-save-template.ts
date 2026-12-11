import { useMutation, useQueryClient } from '@tanstack/react-query';

import { saveTemplate } from './api/cv-builder-api';
import { cvBuilderKeys } from './keys';

export function useSaveTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: saveTemplate,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: cvBuilderKeys.savedTemplates(),
      });
    },
  });
}
