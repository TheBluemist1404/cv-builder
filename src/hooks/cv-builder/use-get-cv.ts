import { useQuery } from '@tanstack/react-query';

import { getCv } from './api/cv-builder-api';
import { cvBuilderKeys } from './keys';

export function useGetCvById(cvId: string) {
  return useQuery({
    queryKey: cvBuilderKeys.cv(cvId),
    queryFn: () => getCv(cvId),
    enabled: !!cvId,
  });
}
