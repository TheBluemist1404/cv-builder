import axios from 'axios';

export const CV_IMPORT_MAX_BYTES = 15 * 1024 * 1024;

export const CV_IMPORT_EXTENSIONS = [
  '.pdf',
  '.doc',
  '.docx',
  '.tex',
  '.latex',
  '.md',
  '.markdown',
  '.txt',
  '.rtf',
  '.odt',
  '.html',
  '.htm',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
] as const;

export const CV_IMPORT_ACCEPT = CV_IMPORT_EXTENSIONS.join(',');

const ALLOWED_MIME_EXACT = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.oasis.opendocument.text',
  'application/rtf',
  'application/x-tex',
  'application/x-latex',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getImportFormatBadge(
  filename: string,
  mimeType?: string,
): string {
  const lowerName = filename.trim().toLowerCase();
  const dotIndex = lowerName.lastIndexOf('.');
  if (dotIndex !== -1 && dotIndex < lowerName.length - 1) {
    const ext = lowerName.slice(dotIndex + 1);
    if (ext === 'jpeg') return 'JPG';
    if (ext === 'latex') return 'TEX';
    if (ext === 'markdown') return 'MD';
    if (ext === 'htm') return 'HTML';
    if (ext.length <= 5) return ext.toUpperCase();
  }

  const lowerMime = mimeType?.trim().toLowerCase() ?? '';
  if (lowerMime === 'application/pdf') return 'PDF';
  if (lowerMime.includes('wordprocessingml')) return 'DOCX';
  if (lowerMime === 'application/msword') return 'DOC';
  if (lowerMime === 'application/x-tex' || lowerMime === 'application/x-latex') {
    return 'TEX';
  }
  if (lowerMime === 'text/markdown') return 'MD';
  if (lowerMime === 'text/html') return 'HTML';
  if (lowerMime === 'text/plain') return 'TXT';
  if (lowerMime === 'image/png') return 'PNG';
  if (lowerMime === 'image/jpeg') return 'JPG';
  if (lowerMime === 'image/webp') return 'WEBP';

  return 'FILE';
}

export function validateImportDocumentFile(file: {
  name: string;
  size: number;
  type?: string;
}): string | null {
  if (file.size <= 0) {
    return 'This file is empty. Please choose a valid CV document.';
  }

  if (file.size > CV_IMPORT_MAX_BYTES) {
    return 'File is larger than 15 MB. Please upload a smaller document.';
  }

  const lowerName = file.name.trim().toLowerCase();
  const hasAllowedExtension = CV_IMPORT_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext),
  );

  const lowerMime = file.type?.trim().toLowerCase() ?? '';
  const hasAllowedMime =
    ALLOWED_MIME_EXACT.has(lowerMime) || lowerMime.startsWith('text/');

  if (!hasAllowedExtension && !hasAllowedMime) {
    return 'Unsupported file type. Upload a PDF, Word, LaTeX, Markdown, text, RTF, HTML, or image file.';
  }

  return null;
}

export function getImportErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const serverMessage = (
      error.response?.data as { message?: string | string[] } | undefined
    )?.message;
    if (Array.isArray(serverMessage) && serverMessage.length > 0) {
      return serverMessage.join('. ');
    }
    if (typeof serverMessage === 'string' && serverMessage.trim()) {
      return serverMessage.trim();
    }
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message.trim();
  }

  return 'Failed to import CV. Please try again.';
}
