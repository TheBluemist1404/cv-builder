import { useQuery } from '@tanstack/react-query';
import axios from 'axios';

import { getCvTemplatesThumbnail } from './api/cv-builder-api';
import { cvBuilderKeys } from './keys';

const THUMBNAIL_STALE_TIME_MS = 240_000;
const THUMBNAIL_GC_TIME_MS = 270_000;

export function useGetCvTemplateThumbnail(
  templateId: string,
  thumbnailKey?: string,
) {
  return useQuery({
    queryKey: cvBuilderKeys.templateThumbnail(templateId),
    queryFn: () => getCvTemplatesThumbnail(templateId),
    enabled: Boolean(templateId && thumbnailKey),
    staleTime: THUMBNAIL_STALE_TIME_MS,
    gcTime: THUMBNAIL_GC_TIME_MS,
    retry: (failureCount, error) =>
      !(axios.isAxiosError(error) && error.response?.status === 404) &&
      failureCount < 2,
  });
}
