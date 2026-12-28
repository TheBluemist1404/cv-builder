import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CV_IMPORT_ACCEPT,
  CV_IMPORT_MAX_BYTES,
  formatFileSize,
  getImportFormatBadge,
  validateImportDocumentFile,
} from '../src/cv/components/create-cv-import-utils.ts';

test('formatFileSize formats bytes, KB, and MB cleanly', () => {
  assert.equal(formatFileSize(0), '0 B');
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(1536), '1.5 KB');
  assert.equal(formatFileSize(2.5 * 1024 * 1024), '2.5 MB');
  assert.equal(formatFileSize(-10), '0 B');
});

test('getImportFormatBadge normalizes extensions and falls back to MIME type', () => {
  assert.equal(getImportFormatBadge('resume.pdf'), 'PDF');
  assert.equal(getImportFormatBadge('cv.DOCX'), 'DOCX');
  assert.equal(getImportFormatBadge('profile.latex'), 'TEX');
  assert.equal(getImportFormatBadge('notes.markdown'), 'MD');
  assert.equal(getImportFormatBadge('scan.jpeg'), 'JPG');
  assert.equal(getImportFormatBadge('cv.htm'), 'HTML');
  assert.equal(getImportFormatBadge('upload', 'application/pdf'), 'PDF');
  assert.equal(getImportFormatBadge('upload', 'text/plain'), 'TXT');
  assert.equal(getImportFormatBadge('upload'), 'FILE');
});

test('validateImportDocumentFile accepts supported CV document types', () => {
  assert.equal(
    validateImportDocumentFile({
      name: 'resume.pdf',
      size: 250_000,
      type: 'application/pdf',
    }),
    null,
  );
  assert.equal(
    validateImportDocumentFile({
      name: 'resume.docx',
      size: 120_000,
      type: '',
    }),
    null,
  );
  assert.equal(
    validateImportDocumentFile({
      name: 'resume.tex',
      size: 4_000,
      type: '',
    }),
    null,
  );
  assert.equal(
    validateImportDocumentFile({
      name: 'resume.md',
      size: 3_000,
      type: 'text/markdown',
    }),
    null,
  );
  assert.equal(
    validateImportDocumentFile({
      name: 'resume-page.webp',
      size: 80_000,
      type: 'image/webp',
    }),
    null,
  );
  assert.equal(
    validateImportDocumentFile({
      name: 'plain-upload',
      size: 1_024,
      type: 'text/plain',
    }),
    null,
  );
  assert.ok(CV_IMPORT_ACCEPT.includes('.pdf'));
  assert.ok(CV_IMPORT_ACCEPT.includes('.tex'));
});

test('validateImportDocumentFile rejects empty, oversized, and unsupported files', () => {
  assert.match(
    validateImportDocumentFile({ name: 'empty.pdf', size: 0 }) ?? '',
    /empty/i,
  );
  assert.match(
    validateImportDocumentFile({
      name: 'huge.pdf',
      size: CV_IMPORT_MAX_BYTES + 1,
    }) ?? '',
    /15 MB/i,
  );
  assert.match(
    validateImportDocumentFile({
      name: 'installer.exe',
      size: 1024,
      type: 'application/octet-stream',
    }) ?? '',
    /Unsupported file type/i,
  );
  assert.match(
    validateImportDocumentFile({
      name: 'archive.zip',
      size: 2048,
      type: 'application/zip',
    }) ?? '',
    /Unsupported file type/i,
  );
});
