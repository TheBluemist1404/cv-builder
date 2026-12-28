import { useMutation, useQueryClient } from '@tanstack/react-query';

import { importCvFromDocument } from './api/cv-builder-api';
import { cvBuilderKeys } from './keys';

export function useImportCv() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      templateId,
      file,
    }: {
      templateId: string;
      file: File;
    }) => importCvFromDocument(templateId, file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cvBuilderKeys.myCvs() });
    },
  });
}
