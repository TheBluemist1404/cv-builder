import { useQuery } from '@tanstack/react-query';

import { getCvTemplate } from './api/cv-builder-api';
import { cvBuilderKeys } from './keys';

export function useGetCvTemplateById(templateId: string) {
  return useQuery({
    queryKey: cvBuilderKeys.template(templateId),
    queryFn: () => getCvTemplate(templateId),
    enabled: !!templateId,
  });
}
