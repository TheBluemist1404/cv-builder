import Handlebars from 'handlebars';

import type { CvType } from '@/types/cv-builder';

import formatDate from './format-date';
import { richTextToTypst } from './rich-text';
import { escapeTypstText } from './typst-escape';

interface FillCvTemplateProps {
  cv: Partial<CvType>;
  template: string;
  hasPhoto?: boolean;
}

type TypstTemplateSchema = {
  hasPhoto: boolean;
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
  cv: Partial<CvType>,
  options?: { hasPhoto?: boolean },
): TypstTemplateSchema {
  return {
    hasPhoto: Boolean(options?.hasPhoto),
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
        link: escapeTypstText(item.link),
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
