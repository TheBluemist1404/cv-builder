import type { CvType, CvVersionSnapshot } from '@/types/cv-builder';

import { computeLineDiff, type DiffLine } from '../ai/text-diff';
import { formatDateRange } from '../document/utils/format-date';
import { richTextToPlainLines } from '../document/utils/rich-text';

export interface SectionDiffSummary {
  id: string;
  title: string;
  beforeText: string;
  afterText: string;
  diffLines: DiffLine[];
}

function formatDetails(source: CvVersionSnapshot): string {
  const fullName = [
    source.personalDetails?.firstName,
    source.personalDetails?.lastName,
  ]
    .filter(Boolean)
    .join(' ')
    .trim();

  return [
    source.title?.trim() ? `Title: ${source.title.trim()}` : '',
    source.description?.trim()
      ? `Description: ${source.description.trim()}`
      : '',
    fullName ? `Name: ${fullName}` : '',
    source.personalDetails?.jobTitle?.trim()
      ? `Job title: ${source.personalDetails.jobTitle.trim()}`
      : '',
    source.personalDetails?.email?.trim()
      ? `Email: ${source.personalDetails.email.trim()}`
      : '',
    source.personalDetails?.phoneNumber?.trim()
      ? `Phone: ${source.personalDetails.phoneNumber.trim()}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function formatSummary(source: CvVersionSnapshot): string {
  return richTextToPlainLines(source.professionalSummary?.summary).trim();
}

function formatWorkExperience(source: CvVersionSnapshot): string {
  return (source.workExperience ?? [])
    .map((item) => {
      const header =
        [item.jobTitle, item.employer].filter(Boolean).join(' · ') ||
        'Untitled role';
      const meta = [
        formatDateRange(item.startDate, item.endDate),
        item.address,
      ]
        .filter(Boolean)
        .join(' · ');
      const body = richTextToPlainLines(item.description).trim();
      return [header, meta, body].filter(Boolean).join('\n');
    })
    .filter(Boolean)
    .join('\n\n');
}

function formatEducation(source: CvVersionSnapshot): string {
  return (source.education ?? [])
    .map((item) => {
      const header =
        [item.degree, item.school].filter(Boolean).join(' · ') ||
        'Untitled education';
      const meta = [
        formatDateRange(item.startDate, item.endDate),
        item.address,
      ]
        .filter(Boolean)
        .join(' · ');
      const body = richTextToPlainLines(item.description).trim();
      return [header, meta, body].filter(Boolean).join('\n');
    })
    .filter(Boolean)
    .join('\n\n');
}

function formatSocialLinks(source: CvVersionSnapshot): string {
  return (source.socialLinks ?? [])
    .map((item) => [item.label, item.link].filter(Boolean).join(': '))
    .filter(Boolean)
    .join('\n');
}

function formatSkills(source: CvVersionSnapshot): string {
  return (source.skills ?? [])
    .map((item) => [item.skill, item.description].filter(Boolean).join(' — '))
    .filter(Boolean)
    .join('\n');
}

function formatProjects(source: CvVersionSnapshot): string {
  return (source.projects ?? [])
    .map((item) => {
      const header =
        [item.projectName, item.builtAt].filter(Boolean).join(' · ') ||
        'Untitled project';
      const meta = formatDateRange(item.startDate, item.endDate);
      const body = richTextToPlainLines(item.description).trim();
      return [header, meta, body].filter(Boolean).join('\n');
    })
    .filter(Boolean)
    .join('\n\n');
}

function formatCustomSections(source: CvVersionSnapshot): string {
  return (source.customSections ?? [])
    .map((item) => {
      const header = item.sectionTitle?.trim() || 'Untitled section';
      const body = richTextToPlainLines(item.sectionContent).trim();
      return [header, body].filter(Boolean).join('\n');
    })
    .filter(Boolean)
    .join('\n\n');
}

function formatTemplateAndStyle(source: CvVersionSnapshot): string {
  return [
    source.templateId ? `Template: ${source.templateId}` : '',
    source.style?.accentColor
      ? `Accent color: ${source.style.accentColor}`
      : '',
    source.style?.fontFamily ? `Typography: ${source.style.fontFamily}` : '',
    source.style?.pageMargin
      ? `Page margins: ${source.style.pageMargin}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

const SECTION_FORMATTERS: Array<{
  id: string;
  title: string;
  format: (source: CvVersionSnapshot) => string;
}> = [
  { id: 'details', title: 'Title & details', format: formatDetails },
  { id: 'summary', title: 'Professional summary', format: formatSummary },
  {
    id: 'workExperience',
    title: 'Work experience',
    format: formatWorkExperience,
  },
  { id: 'education', title: 'Education', format: formatEducation },
  { id: 'socialLinks', title: 'Links', format: formatSocialLinks },
  { id: 'skills', title: 'Skills', format: formatSkills },
  { id: 'projects', title: 'Projects', format: formatProjects },
  {
    id: 'customSections',
    title: 'Custom sections',
    format: formatCustomSections,
  },
  {
    id: 'style',
    title: 'Template & style',
    format: formatTemplateAndStyle,
  },
];

/**
 * Computes per-section line diffs showing what will change if `versionSnapshot`
 * replaces `currentCv` (removed = current CV, added = selected version).
 */
export function buildVersionDiffSections(
  versionSnapshot: CvVersionSnapshot,
  currentCv: CvType,
): SectionDiffSummary[] {
  const sections: SectionDiffSummary[] = [];

  for (const section of SECTION_FORMATTERS) {
    const beforeText = section.format(currentCv);
    const afterText = section.format(versionSnapshot);

    if (beforeText === afterText) continue;

    sections.push({
      id: section.id,
      title: section.title,
      beforeText,
      afterText,
      diffLines: computeLineDiff(beforeText, afterText),
    });
  }

  return sections;
}
