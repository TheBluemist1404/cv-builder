export const cvBuilderKeys = {
  all: ['cv-builder'] as const,
  allTemplates: (page?: number, pageSize?: number, q?: string, tag?: string) =>
    page !== undefined && pageSize !== undefined
      ? ([
          ...cvBuilderKeys.all,
          'templates',
          {
            page,
            pageSize,
            ...(q?.trim() ? { q: q.trim() } : {}),
            ...(tag && tag !== 'all-templates' ? { tag } : {}),
          },
        ] as const)
      : ([...cvBuilderKeys.all, 'templates'] as const),
  savedTemplates: (page?: number, pageSize?: number) =>
    page !== undefined && pageSize !== undefined
      ? ([...cvBuilderKeys.all, 'saved-templates', { page, pageSize }] as const)
      : ([...cvBuilderKeys.all, 'saved-templates'] as const),
  myCvs: (page?: number, pageSize?: number, q?: string) =>
    page !== undefined && pageSize !== undefined
      ? ([
          ...cvBuilderKeys.all,
          'my-cvs',
          {
            page,
            pageSize,
            ...(q?.trim() ? { q: q.trim() } : {}),
          },
        ] as const)
      : ([...cvBuilderKeys.all, 'my-cvs'] as const),
  cv: (cvId: string) => [...cvBuilderKeys.all, 'cv', cvId] as const,
  template: (templateId: string) =>
    [...cvBuilderKeys.all, 'template', templateId] as const,
  templateThumbnail: (templateId: string) =>
    [
      ...cvBuilderKeys.all,
      'template',
      templateId,
      'thumbnail',
      'download-url',
    ] as const,
  cvThumbnail: (cvId: string) =>
    [...cvBuilderKeys.all, 'cv', cvId, 'thumbnail', 'download-url'] as const,
  cvThumbnailUploadUrl: (cvId: string) =>
    [...cvBuilderKeys.all, 'cv', cvId, 'thumbnail', 'upload-url'] as const,
  cvPhoto: (cvId: string) =>
    [...cvBuilderKeys.all, 'cv', cvId, 'photo', 'download-url'] as const,
  cvVersions: (cvId: string) =>
    [...cvBuilderKeys.all, 'cv-versions', cvId] as const,
  aiStudio: () => [...cvBuilderKeys.all, 'ai-studio'] as const,
};
