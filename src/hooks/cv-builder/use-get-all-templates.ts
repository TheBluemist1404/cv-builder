import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { getAllTemplates } from './api/cv-builder-api';
import { cvBuilderKeys } from './keys';

export function useGetAllTemplates(
  page = 1,
  pageSize = 20,
  options?: { q?: string; tag?: string },
) {
  const q = options?.q;
  const tag = options?.tag;
  return useQuery({
    queryKey: cvBuilderKeys.allTemplates(page, pageSize, q, tag),
    queryFn: () => getAllTemplates(page, pageSize, { q, tag }),
    placeholderData: keepPreviousData,
  });
}
