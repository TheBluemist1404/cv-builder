import { useMutation, useQueryClient } from '@tanstack/react-query';

import { duplicateCv } from './api/cv-builder-api';
import { cvBuilderKeys } from './keys';

export function useDuplicateCv() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (cvId: string) => duplicateCv(cvId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cvBuilderKeys.myCvs() });
    },
  });
}
