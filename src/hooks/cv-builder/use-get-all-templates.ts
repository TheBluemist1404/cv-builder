import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { getAllTemplates } from './api/cv-builder-api';
import { cvBuilderKeys } from './keys';

export function useGetAllTemplates(page = 1, pageSize = 20) {
  return useQuery({
    queryKey: cvBuilderKeys.allTemplates(page, pageSize),
    queryFn: () => getAllTemplates(page, pageSize),
    placeholderData: keepPreviousData,
  });
}
