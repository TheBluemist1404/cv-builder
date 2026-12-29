import Handlebars from 'handlebars';

import type { CvType } from '@/types/cv-builder';

import formatDate from './format-date';
import { formatDisplayLink, formatSafeTypstHref } from './format-link';
import { richTextToTypst } from './rich-text';
import { escapeTypstText } from './typst-escape';

export type CvStyleInput = {
  accentColor?: string;
  fontFamily?: string;
  pageMargin?: string;
};

export type SafeTypstStyle = {
  accentColor: string;
  fontFamily: string;
  marginX: string;
  marginY: string;
};

const ALLOWED_ACCENT_COLORS = new Set([
  '#0B2878',
  '#3454D1',
  '#0F766E',
  '#6F1D2B',
  '#C2415D',
  '#9A6B22',
  '#334155',
]);

const ALLOWED_FONTS = new Set([
  'New Computer Modern',
  'Libertinus Serif',
  'DejaVu Sans Mono',
]);

const MARGIN_PRESETS = new Map<string, { marginX: string; marginY: string }>([
  ['compact', { marginX: '0.48in', marginY: '0.45in' }],
  ['spacious', { marginX: '0.78in', marginY: '0.72in' }],
]);

/**
 * Validates and resolves CV style options against strict Typst allowlists
 * so untrusted values cannot inject raw Typst syntax.
 */
export function resolveSafeTypstStyle(style?: CvStyleInput): SafeTypstStyle {
  const normalizedAccent =
    typeof style?.accentColor === 'string'
      ? style.accentColor.trim().toUpperCase()
      : '';
  const accentColor = ALLOWED_ACCENT_COLORS.has(normalizedAccent)
    ? normalizedAccent
    : '';

  const normalizedFont =
    typeof style?.fontFamily === 'string' ? style.fontFamily.trim() : '';
  const fontFamily = ALLOWED_FONTS.has(normalizedFont) ? normalizedFont : '';

  const normalizedMargin =
    typeof style?.pageMargin === 'string' ? style.pageMargin.trim() : '';
  const margin = MARGIN_PRESETS.get(normalizedMargin) ?? {
    marginX: '',
    marginY: '',
  };

  return {
    accentColor,
    fontFamily,
    marginX: margin.marginX,
    marginY: margin.marginY,
  };
}

interface FillCvTemplateProps {
  cv: Partial<CvType> & { style?: CvStyleInput };
  template: string;
  hasPhoto?: boolean;
}

type TypstTemplateSchema = {
  hasPhoto: boolean;
  style: SafeTypstStyle;
  personalDetails: {
    jobTitle: string;
    firstName: string;
    lastName: string;
    email: string;
    phoneNumber: string;
  };
  professionalSummary: {
    summary: string;
  };
  education: Array<{
    school: string;
    degree: string;
    startDate: string; // Formatted date string (e.g., "August 2018")
    endDate: string | 'current'; // Formatted date string or "current"
    address: string;
    description: string;
  }>;
  workExperience: Array<{
    jobTitle: string;
    employer: string;
    startDate: string; // Formatted date string (e.g., "January 2023")
    endDate: string | 'current'; // Formatted date string or "current"
    address: string;
    description: string; // Multi-line string with bullet points separated by \n
  }>;
  socialLinks: Array<{
    label: string;
    link: string;
    href: string;
  }>;
  skills: Array<{
    skill: string; // Skill category (e.g., "Languages", "Libraries or Frameworks")
    description: string; // Comma-separated list of technologies
  }>;
  projects: Array<{
    projectName: string;
    builtAt: string; // Company/organization name
    startDate: string; // Formatted date string
    endDate: string | 'current'; // Formatted date string or "current"
    description: string; // Multi-line string with bullet points separated by \n
  }>;
  customSections: Array<{
    sectionTitle: string;
    sectionContent: string;
  }>;
};

// type TypstTemplateSchema = Omit<CvType, "templateId">;
/**
 * Example data transformer function
 * Converts CvType to TypstTemplateSchema format
 */
function formatEndDate(
  startDate: string | null | undefined,
  endDate: string | null | undefined,
): string {
  if (endDate?.trim()) {
    return formatDate(endDate);
  }
  return formatDate(startDate) ? 'Current' : '';
}

/**
 * Converts CvType into a Typst-escaped Handlebars view model.
 */
export function transformCvToTypstSchema(
  cv: Partial<CvType> & { style?: CvStyleInput },
  options?: { hasPhoto?: boolean },
): TypstTemplateSchema {
  return {
    hasPhoto: Boolean(options?.hasPhoto),
    style: resolveSafeTypstStyle(cv.style),
    personalDetails: {
      jobTitle: escapeTypstText(cv.personalDetails?.jobTitle),
      firstName: escapeTypstText(cv.personalDetails?.firstName),
      lastName: escapeTypstText(cv.personalDetails?.lastName),
      email: escapeTypstText(cv.personalDetails?.email),
      phoneNumber: escapeTypstText(cv.personalDetails?.phoneNumber),
    },
    professionalSummary: {
      summary: richTextToTypst(cv.professionalSummary?.summary, {
        allowBullets: true,
      }),
    },
    education:
      cv.education?.map((edu) => ({
        school: escapeTypstText(edu.school),
        degree: escapeTypstText(edu.degree),
        startDate: escapeTypstText(formatDate(edu.startDate)),
        endDate: escapeTypstText(formatEndDate(edu.startDate, edu.endDate)),
        address: escapeTypstText(edu.address),
        description: richTextToTypst(edu.description, { allowBullets: true }),
      })) || [],
    workExperience:
      cv.workExperience?.map((exp) => ({
        jobTitle: escapeTypstText(exp.jobTitle),
        employer: escapeTypstText(exp.employer),
        startDate: escapeTypstText(formatDate(exp.startDate)),
        endDate: escapeTypstText(formatEndDate(exp.startDate, exp.endDate)),
        address: escapeTypstText(exp.address),
        description: richTextToTypst(exp.description, { allowBullets: true }),
      })) || [],
    socialLinks:
      cv.socialLinks?.map((item) => ({
        label: escapeTypstText(item.label),
        link: escapeTypstText(formatDisplayLink(item.link)),
        href: formatSafeTypstHref(item.link),
      })) || [],
    skills:
      cv.skills?.map((item) => ({
        skill: escapeTypstText(item.skill),
        description: escapeTypstText(item.description),
      })) || [],
    projects:
      cv.projects?.map((proj) => ({
        projectName: escapeTypstText(proj.projectName),
        builtAt: escapeTypstText(proj.builtAt),
        startDate: escapeTypstText(formatDate(proj.startDate)),
        endDate: escapeTypstText(formatEndDate(proj.startDate, proj.endDate)),
        description: richTextToTypst(proj.description, { allowBullets: true }),
      })) || [],
    customSections:
      cv.customSections?.map((section) => ({
        sectionTitle: escapeTypstText(section.sectionTitle),
        sectionContent: richTextToTypst(section.sectionContent, {
          allowBullets: true,
        }),
      })) || [],
  };
}

export function fillCvTemplate({
  cv,
  template,
  hasPhoto = false,
}: FillCvTemplateProps) {
  if (!cv || !template) {
    throw new Error('CV data or template is missing');
  }

  const cvData = transformCvToTypstSchema(cv, { hasPhoto });

  const fillTemplate = Handlebars.compile(template, {
    strict: true,
    noEscape: true,
  });

  return fillTemplate(cvData);
}
