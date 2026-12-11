import { useMutation, useQueryClient } from '@tanstack/react-query';

import { deleteCv } from './api/cv-builder-api';
import { cvBuilderKeys } from './keys';

export function useDeleteCv() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteCv,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cvBuilderKeys.myCvs() });
    },
  });
}
