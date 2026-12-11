import { useMutation, useQueryClient } from '@tanstack/react-query';

import { deleteSavedTemplate } from './api/cv-builder-api';
import { cvBuilderKeys } from './keys';

export function useDeleteSavedTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteSavedTemplate,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: cvBuilderKeys.savedTemplates(),
      });
    },
  });
}
