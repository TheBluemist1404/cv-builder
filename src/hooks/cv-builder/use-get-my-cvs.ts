import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { getMyCvs } from './api/cv-builder-api';
import { cvBuilderKeys } from './keys';

export function useGetMyCvs(page = 1, pageSize = 12) {
  return useQuery({
    queryKey: cvBuilderKeys.myCvs(page, pageSize),
    queryFn: () => getMyCvs(page, pageSize),
    placeholderData: keepPreviousData,
  });
}
