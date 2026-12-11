import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { getSavedTemplates } from './api/cv-builder-api';
import { cvBuilderKeys } from './keys';

export function useSavedTemplates(page = 1, pageSize = 12) {
  return useQuery({
    queryKey: cvBuilderKeys.savedTemplates(page, pageSize),
    queryFn: () => getSavedTemplates(page, pageSize),
    placeholderData: keepPreviousData,
  });
}
