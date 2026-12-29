import axios from 'axios';

import type {
  CvType,
  CvVersionSource,
  CvVersionType,
  ImportCvResponse,
  PaginatedResponse,
  TemplateType,
} from '@/types/cv-builder';

export const CV_BUILDER_API_PREFIX = '/v1/cv-builder';
export const CV_BUILDER_TEMPLATE_API_PREFIX = `${CV_BUILDER_API_PREFIX}/cv-templates`;
export const CV_BUILDER_CV_API_PREFIX = `${CV_BUILDER_API_PREFIX}/cvs`;

const cvBuilderApi = axios.create();

export async function getAllTemplates(
  page = 1,
  pageSize = 20,
  options?: { q?: string; tag?: string },
) {
  const q = options?.q?.trim();
  const tag = options?.tag;
  const response = await cvBuilderApi.get<PaginatedResponse<TemplateType>>(
    CV_BUILDER_TEMPLATE_API_PREFIX,
    {
      params: {
        page,
        pageSize,
        ...(q ? { q } : {}),
        ...(tag && tag !== 'all-templates' ? { tag } : {}),
      },
    },
  );
  return response.data;
}

export async function getSavedTemplates(page = 1, pageSize = 12) {
  const response = await cvBuilderApi.get<PaginatedResponse<TemplateType>>(
    `${CV_BUILDER_TEMPLATE_API_PREFIX}/saved`,
    { params: { page, pageSize } },
  );
  return response.data;
}

export async function saveTemplate(templateId: string) {
  const response = await cvBuilderApi.post<TemplateType>(
    `${CV_BUILDER_TEMPLATE_API_PREFIX}/saved/${templateId}`,
  );
  return response.data;
}

export async function deleteSavedTemplate(templateId: string) {
  await cvBuilderApi.delete(
    `${CV_BUILDER_TEMPLATE_API_PREFIX}/saved/${templateId}`,
  );
}

export async function getCvTemplate(templateId: string) {
  const response = await cvBuilderApi.get<{ template: string }>(
    `${CV_BUILDER_TEMPLATE_API_PREFIX}/${templateId}`,
  );
  return response.data.template;
}

export async function getCvTemplatesThumbnail(templateId: string) {
  const response = await cvBuilderApi.get<{ downloadUrl: string }>(
    `${CV_BUILDER_TEMPLATE_API_PREFIX}/${templateId}/thumbnail/download-url`,
  );
  return response.data.downloadUrl;
}

export async function getMyCvs(page = 1, pageSize = 12, q?: string) {
  const trimmedQ = q?.trim();
  const response = await cvBuilderApi.get<PaginatedResponse<CvType>>(
    `${CV_BUILDER_CV_API_PREFIX}/me`,
    {
      params: {
        page,
        pageSize,
        ...(trimmedQ ? { q: trimmedQ } : {}),
      },
    },
  );
  return response.data;
}

export async function duplicateCv(cvId: string) {
  const response = await cvBuilderApi.post<CvType>(
    `${CV_BUILDER_CV_API_PREFIX}/${cvId}/duplicate`,
  );
  return response.data;
}

export async function importCvFromDocument(
  templateId: string,
  file: File,
): Promise<ImportCvResponse> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('templateId', templateId);
  const response = await cvBuilderApi.post<ImportCvResponse>(
    `${CV_BUILDER_CV_API_PREFIX}/import`,
    formData,
    { timeout: 60_000 },
  );
  return response.data;
}

export async function createCv(templateId: string) {
  const response = await cvBuilderApi.post<CvType>(CV_BUILDER_CV_API_PREFIX, {
    templateId,
  });
  return response.data;
}

export async function deleteCv(cvId: string) {
  await cvBuilderApi.delete(`${CV_BUILDER_CV_API_PREFIX}/${cvId}`);
}

export async function getCv(cvId: string) {
  const response = await cvBuilderApi.get<CvType>(
    `${CV_BUILDER_CV_API_PREFIX}/${cvId}`,
  );
  return response.data;
}

export async function updateCv(cvId: string, data: Partial<CvType>) {
  const response = await cvBuilderApi.patch<CvType>(
    `${CV_BUILDER_CV_API_PREFIX}/${cvId}`,
    data,
  );
  return response.data;
}

export async function getCvThumbnailDownloadUrl(cvId: string) {
  const response = await cvBuilderApi.get<{ downloadUrl: string }>(
    `${CV_BUILDER_CV_API_PREFIX}/${cvId}/thumbnail/download-url`,
  );
  return response.data.downloadUrl;
}

export async function createCvThumbnailUploadUrl(
  cvId: string,
  contentType: string,
) {
  const response = await cvBuilderApi.put<{ uploadUrl: string }>(
    `${CV_BUILDER_CV_API_PREFIX}/${cvId}/thumbnail/upload-url`,
    { contentType },
  );
  return response.data.uploadUrl;
}

export async function uploadCvThumbnail(uploadUrl: string, thumbnail: Blob) {
  await axios.put(uploadUrl, thumbnail, {
    headers: {
      'Content-Type': thumbnail.type,
    },
  });
}

export async function confirmCvThumbnailUpload(cvId: string) {
  const response = await cvBuilderApi.post<CvType>(
    `${CV_BUILDER_CV_API_PREFIX}/${cvId}/thumbnail/confirm`,
  );
  return response.data;
}

export async function getCvPhotoDownloadUrl(cvId: string) {
  const response = await cvBuilderApi.get<{ downloadUrl: string }>(
    `${CV_BUILDER_CV_API_PREFIX}/${cvId}/photo/download-url`,
  );
  return response.data.downloadUrl;
}

export async function createCvPhotoUploadUrl(
  cvId: string,
  contentType: string,
) {
  const response = await cvBuilderApi.put<{ uploadUrl: string }>(
    `${CV_BUILDER_CV_API_PREFIX}/${cvId}/photo/upload-url`,
    { contentType },
  );
  return response.data.uploadUrl;
}

export async function uploadCvPhoto(uploadUrl: string, photo: Blob) {
  await axios.put(uploadUrl, photo, {
    headers: {
      'Content-Type': photo.type,
    },
  });
}

export async function confirmCvPhotoUpload(cvId: string) {
  const response = await cvBuilderApi.post<CvType>(
    `${CV_BUILDER_CV_API_PREFIX}/${cvId}/photo/confirm`,
  );
  return response.data;
}

export async function deleteCvPhoto(cvId: string) {
  await cvBuilderApi.delete(`${CV_BUILDER_CV_API_PREFIX}/${cvId}/photo`);
}

export async function getCvVersions(cvId: string): Promise<CvVersionType[]> {
  const response = await cvBuilderApi.get<CvVersionType[]>(
    `${CV_BUILDER_CV_API_PREFIX}/${cvId}/versions`,
  );
  return response.data;
}

export async function createCvVersion(
  cvId: string,
  payload?: { label?: string; source?: CvVersionSource },
): Promise<CvVersionType> {
  const response = await cvBuilderApi.post<CvVersionType>(
    `${CV_BUILDER_CV_API_PREFIX}/${cvId}/versions`,
    payload ?? {},
  );
  return response.data;
}

export async function restoreCvVersion(
  cvId: string,
  versionId: string,
): Promise<CvType> {
  const response = await cvBuilderApi.post<CvType>(
    `${CV_BUILDER_CV_API_PREFIX}/${cvId}/versions/${versionId}/restore`,
  );
  return response.data;
}

export async function deleteCvVersion(
  cvId: string,
  versionId: string,
): Promise<void> {
  await cvBuilderApi.delete(
    `${CV_BUILDER_CV_API_PREFIX}/${cvId}/versions/${versionId}`,
  );
}
