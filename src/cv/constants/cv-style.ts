import type { CSSProperties } from 'react';

import type { CvPageMargin } from '@/types/cv-builder';

export interface CvAccentColorOption {
  value: string;
  label: string;
}

export interface CvFontFamilyOption {
  value: string;
  label: string;
  preview: string;
}

export interface CvPageMarginOption {
  value: CvPageMargin | '';
  label: string;
  hint: string;
}

export const CV_ACCENT_COLORS: CvAccentColorOption[] = [
  { value: '', label: 'Template default' },
  { value: '#0B2878', label: 'Blueprint Blue' },
  { value: '#3454D1', label: 'Cobalt' },
  { value: '#0F766E', label: 'Deep Teal' },
  { value: '#6F1D2B', label: 'Burgundy' },
  { value: '#C2415D', label: 'Coral Rose' },
  { value: '#9A6B22', label: 'Warm Gold' },
  { value: '#334155', label: 'Slate Ink' },
];

export const CV_FONT_FAMILIES: CvFontFamilyOption[] = [
  {
    value: '',
    label: 'Template default',
    preview: 'Uses selected template typeface',
  },
  {
    value: 'New Computer Modern',
    label: 'Classic Serif',
    preview: 'Traditional academic proportions',
  },
  {
    value: 'Libertinus Serif',
    label: 'Editorial Serif',
    preview: 'Crisp high-contrast book typography',
  },
  {
    value: 'DejaVu Sans Mono',
    label: 'Technical Mono',
    preview: 'Monospaced engineering look',
  },
];

export const CV_PAGE_MARGINS: CvPageMarginOption[] = [
  { value: '', label: 'Standard', hint: 'Template default margins' },
  {
    value: 'compact',
    label: 'Compact',
    hint: 'Tighter margins · fits more per page',
  },
  {
    value: 'spacious',
    label: 'Spacious',
    hint: 'Wider margins · extra breathing room',
  },
];

/**
 * Returns inline background style for an accent color swatch outside TSX files
 * so UI components remain free of raw hex literals.
 */
export function getSwatchStyle(
  option: CvAccentColorOption,
): CSSProperties | undefined {
  return option.value ? { backgroundColor: option.value } : undefined;
}
