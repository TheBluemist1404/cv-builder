import { Injectable } from '@nestjs/common';
import type {
  CustomSectionInputDto,
  EducationInputDto,
  ProjectInputDto,
  SkillInputDto,
  SocialLinkInputDto,
  WorkExperienceInputDto,
} from '../dtos';
import type { CvImportExtractResult, CvImportExtractor, ExtractedCvDraft } from './cv-import.types';
import {
  cleanStemTitle,
  normalizeCvDate,
  normalizeDescriptionBullets,
} from './date-and-text.utils';

type KnownSectionKind =
  | 'summary'
  | 'experience'
  | 'education'
  | 'skills'
  | 'projects'
  | 'social';

interface ParsedSection {
  kind: KnownSectionKind | 'custom';
  title: string;
  lines: string[];
}

const KNOWN_HEADING_MAP: Record<string, KnownSectionKind> = {
  summary: 'summary',
  'professional summary': 'summary',
  'career summary': 'summary',
  'executive summary': 'summary',
  profile: 'summary',
  'professional profile': 'summary',
  about: 'summary',
  'about me': 'summary',
  objective: 'summary',
  'career objective': 'summary',
  experience: 'experience',
  'work experience': 'experience',
  'professional experience': 'experience',
  employment: 'experience',
  'employment history': 'experience',
  'career history': 'experience',
  'work history': 'experience',
  'relevant experience': 'experience',
  education: 'education',
  'academic background': 'education',
  'academic history': 'education',
  qualifications: 'education',
  'education and training': 'education',
  'education & training': 'education',
  skills: 'skills',
  'technical skills': 'skills',
  'core competencies': 'skills',
  competencies: 'skills',
  technologies: 'skills',
  'tech stack': 'skills',
  'skills & tools': 'skills',
  'skills and tools': 'skills',
  'key skills': 'skills',
  projects: 'projects',
  'selected projects': 'projects',
  'personal projects': 'projects',
  'key projects': 'projects',
  'notable projects': 'projects',
  links: 'social',
  'social links': 'social',
  profiles: 'social',
  'online profiles': 'social',
};

const KNOWN_CUSTOM_HEADINGS = new Set([
  'awards',
  'academic awards',
  'awards & honors',
  'awards and honors',
  'honors',
  'honors & awards',
  'honors and awards',
  'scholarships',
  'extracurricular activities',
  'certifications',
  'certificates',
  'licenses',
  'licenses & certifications',
  'publications',
  'languages',
  'volunteering',
  'volunteer experience',
  'leadership',
  'interests',
  'activities',
  'patents',
  'talks',
  'speaking',
  'references',
  'courses',
  'achievements',
]);

const DATE_TOKEN_PATTERN =
  '(?:(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?\\s*,?\\s*\\d{4}|\\d{4}[-/.]\\d{1,2}(?:[-/.]\\d{1,2})?|\\d{1,2}[-/.]\\d{4}|\\d{4})';
const END_TOKEN_PATTERN = `(?:Present|Current|Now|Ongoing|Today|To Date|Till Date|${DATE_TOKEN_PATTERN})`;
const DATE_RANGE_REGEX = new RegExp(
  `\\(?(?:From\\s+)?(${DATE_TOKEN_PATTERN})\\s*(?:to|[-–—~])\\s*(${END_TOKEN_PATTERN})\\)?`,
  'i',
);

const EMAIL_REGEX = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const URL_REGEX =
  /(?:https?:\/\/|www\.)[^\s<>()]+|(?:linkedin\.com\/(?:in|pub)\/|github\.com\/|gitlab\.com\/|x\.com\/|twitter\.com\/)[^\s<>()]+/gi;
const PHONE_REGEX = /(?:\(\+?\d{1,4}\)|\+?\d{1,3})[\s.-]?(?:\(\d{2,4}\)|\d{2,4})(?:[\s.-]?\d{2,5}){1,3}\b/g;

const SCHOOL_KEYWORDS = /\b(?:university|college|institute|school|academy|polytechnic|faculty|mit|stanford|harvard|berkeley|oxford|cambridge)\b/i;
const DEGREE_KEYWORDS = /\b(?:b\.?s\.?|b\.?a\.?|b\.?eng\.?|m\.?s\.?|m\.?a\.?|m\.?eng\.?|m\.?b\.?a\.?|ph\.?d\.?|bachelor|master|doctorate|associate|diploma|certificate|computer science|engineering)\b/i;

function normalizeHeadingCandidate(line: string): string {
  return line
    .trim()
    .replace(/^[\d.)]+\s*/, '')
    .replace(/[:\-–—]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function classifyHeading(
  rawLine: string,
  prevLineBlank: boolean,
): { kind: KnownSectionKind | 'custom'; title: string } | null {
  const trimmed = rawLine.trim();
  if (!trimmed || trimmed.length > 50) return null;
  if (/^[-*•◦▪\d]/.test(trimmed) && !/^\d+\.\s+[A-Za-z]/.test(trimmed)) return null;
  if (trimmed.includes('@') || /https?:\/\//i.test(trimmed)) return null;
  if (DATE_RANGE_REGEX.test(trimmed)) return null;
  if (/[.!?]$/.test(trimmed)) return null;

  const cleaned = normalizeHeadingCandidate(trimmed);
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();

  if (lower in KNOWN_HEADING_MAP) {
    return { kind: KNOWN_HEADING_MAP[lower], title: cleaned };
  }

  if (KNOWN_CUSTOM_HEADINGS.has(lower)) {
    return { kind: 'custom', title: cleaned };
  }

  // Allow ALL-CAPS standalone headings preceded by a blank line
  const isAllCapsHeading =
    prevLineBlank &&
    cleaned.length >= 4 &&
    cleaned.length <= 35 &&
    /^[A-Z][A-Z\s&/]+$/.test(cleaned) &&
    cleaned.split(/\s+/).length <= 4;

  if (isAllCapsHeading) {
    return { kind: 'custom', title: cleaned };
  }

  return null;
}

function inferSocialLabel(url: string): string {
  const lower = url.toLowerCase();
  if (lower.includes('linkedin.com')) return 'LinkedIn';
  if (lower.includes('github.com')) return 'GitHub';
  if (lower.includes('gitlab.com')) return 'GitLab';
  if (lower.includes('twitter.com') || lower.includes('x.com')) return 'Twitter / X';
  if (lower.includes('dribbble.com')) return 'Dribbble';
  if (lower.includes('behance.net')) return 'Behance';
  if (lower.includes('medium.com')) return 'Medium';
  return 'Website';
}

function extractSocialLinks(text: string): SocialLinkInputDto[] {
  const seen = new Set<string>();
  const links: SocialLinkInputDto[] = [];
  const matches = text.match(URL_REGEX) ?? [];

  for (const raw of matches) {
    const cleaned = raw.replace(/[.,;)\]]+$/, '');
    const normalizedUrl = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    const key = normalizedUrl.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    links.push({
      label: inferSocialLabel(normalizedUrl),
      link: normalizedUrl,
    });
  }

  return links;
}

function extractDateRange(line: string): {
  startDate: string;
  endDate: string;
  remainingText: string;
} | null {
  const match = DATE_RANGE_REGEX.exec(line);
  if (!match) return null;

  const startDate = normalizeCvDate(match[1]);
  const endDate = normalizeCvDate(match[2]);
  const remainingText = `${line.slice(0, match.index)} ${line.slice(match.index + match[0].length)}`
    .replace(/\s*[|•·]\s*$/, '')
    .replace(/^\s*[|•·]\s*/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return { startDate, endDate, remainingText };
}

function splitIntoEntries(lines: string[]): string[][] {
  const entries: string[][] = [];
  let current: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (current.length > 0) {
        entries.push(current);
        current = [];
      }
      continue;
    }

    const isBullet = /^[-*•◦▪‣]/.test(trimmed);
    const hasDateRange = DATE_RANGE_REGEX.test(trimmed);
    const prevLine = current.length > 0 ? current[current.length - 1].trim() : '';
    const currentHasBullets = current.some((line) => /^[-*•◦▪‣]/.test(line.trim()));
    const currentHasDateRange = current.some((line) => DATE_RANGE_REGEX.test(line));
    const looksLikeContinuation =
      prevLine.length > 0 &&
      /^[-*•◦▪‣]/.test(prevLine) &&
      !isBullet &&
      !hasDateRange &&
      (/^[a-z]/.test(trimmed) || (!/[|]/.test(trimmed) && !/:\s*$/.test(prevLine) && !/[.!?]$/.test(prevLine)));

    if (
      current.length > 0 &&
      !isBullet &&
      !looksLikeContinuation &&
      (currentHasBullets || (hasDateRange && (currentHasDateRange || current.length >= 2)))
    ) {
      entries.push(current);
      current = [trimmed];
    } else if (looksLikeContinuation) {
      const separator = prevLine.endsWith('/') ? '' : ' ';
      current[current.length - 1] = `${current[current.length - 1]}${separator}${trimmed}`;
    } else {
      current.push(trimmed);
    }
  }

  if (current.length > 0) {
    entries.push(current);
  }

  return entries;
}

function splitHeaderParts(line: string): string[] {
  if (line.includes('|')) {
    return line.split('|').map((p) => p.trim()).filter(Boolean);
  }
  if (/\s+[@]\s+/.test(line)) {
    return line.split(/\s+@\s+/).map((p) => p.trim()).filter(Boolean);
  }
  if (/\s+at\s+/i.test(line)) {
    return line.split(/\s+at\s+/i).map((p) => p.trim()).filter(Boolean);
  }
  if (/\s+[–—]\s+/.test(line)) {
    return line.split(/\s+[–—]\s+/).map((p) => p.trim()).filter(Boolean);
  }
  if (/\s+-\s+/.test(line)) {
    return line.split(/\s+-\s+/).map((p) => p.trim()).filter(Boolean);
  }
  return [line.trim()];
}

function parseEntryScaffold(entryLines: string[]): {
  headerParts: string[];
  startDate: string;
  endDate: string;
  bodyLines: string[];
} {
  let startDate = '';
  let endDate = '';
  const headerLines: string[] = [];
  const bodyLines: string[] = [];

  for (let i = 0; i < entryLines.length; i += 1) {
    const line = entryLines[i];
    if (/^[-*•◦▪‣]/.test(line)) {
      bodyLines.push(...entryLines.slice(i));
      break;
    }

    if (!startDate) {
      const dateInfo = extractDateRange(line);
      if (dateInfo) {
        startDate = dateInfo.startDate;
        endDate = dateInfo.endDate;
        if (dateInfo.remainingText) {
          headerLines.push(dateInfo.remainingText);
        }
        continue;
      }
    }

    if (headerLines.length < 2 && line.length <= 120) {
      headerLines.push(line);
    } else {
      bodyLines.push(...entryLines.slice(i));
      break;
    }
  }

  const headerParts = headerLines.flatMap(splitHeaderParts);
  return { headerParts, startDate, endDate, bodyLines };
}

function parseWorkExperience(lines: string[]): WorkExperienceInputDto[] {
  return splitIntoEntries(lines)
    .map((entryLines): WorkExperienceInputDto | null => {
      const { headerParts, startDate, endDate, bodyLines } = parseEntryScaffold(entryLines);
      const jobTitle = headerParts[0] ?? '';
      const employer = headerParts[1] ?? '';
      const address = headerParts[2] ?? '';
      const description = normalizeDescriptionBullets(bodyLines);

      if (!jobTitle && !employer && !description) return null;

      return {
        jobTitle,
        employer,
        startDate,
        endDate,
        address,
        description,
      };
    })
    .filter((item): item is WorkExperienceInputDto => item !== null);
}

function parseEducation(lines: string[]): EducationInputDto[] {
  return splitIntoEntries(lines)
    .map((entryLines): EducationInputDto | null => {
      const { headerParts, startDate, endDate, bodyLines } = parseEntryScaffold(entryLines);
      let school = '';
      let degree = '';
      let address = '';

      for (const part of headerParts) {
        if (!school && SCHOOL_KEYWORDS.test(part)) {
          school = part;
        } else if (!degree && DEGREE_KEYWORDS.test(part)) {
          degree = part;
        } else if (!school) {
          school = part;
        } else if (!degree) {
          degree = part;
        } else if (!address) {
          address = part;
        }
      }

      const description = normalizeDescriptionBullets(bodyLines);
      if (!school && !degree && !description) return null;

      return {
        school,
        degree,
        startDate,
        endDate,
        address,
        description,
      };
    })
    .filter((item): item is EducationInputDto => item !== null);
}

function parseProjects(lines: string[]): ProjectInputDto[] {
  return splitIntoEntries(lines)
    .map((entryLines): ProjectInputDto | null => {
      const { headerParts, startDate, endDate, bodyLines } = parseEntryScaffold(entryLines);
      const projectName = headerParts[0] ?? '';
      const builtAt = headerParts[1] ?? '';
      const description = normalizeDescriptionBullets(bodyLines);

      if (!projectName && !description) return null;

      return {
        projectName,
        builtAt,
        startDate,
        endDate,
        description,
      };
    })
    .filter((item): item is ProjectInputDto => item !== null);
}

function parseSkills(lines: string[]): SkillInputDto[] {
  const skills: SkillInputDto[] = [];
  const seen = new Set<string>();

  for (const rawLine of lines) {
    const line = rawLine.trim().replace(/^[-*•◦▪‣]\s*/, '');
    if (!line) continue;

    const categoryMatch = /^([A-Za-z0-9 &/+.#-]{2,35}):\s*(.+)$/.exec(line);
    if (categoryMatch) {
      const skillName = categoryMatch[1].trim();
      const description = categoryMatch[2].trim();
      const key = skillName.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        skills.push({ skill: skillName, description });
      }
      continue;
    }

    const tokens = line
      .split(/[,|•·;]+/)
      .map((token) => token.trim())
      .filter((token) => token.length > 0 && token.length <= 60);

    for (const token of tokens) {
      const key = token.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      skills.push({ skill: token, description: '' });
      if (skills.length >= 40) return skills;
    }
  }

  return skills;
}

function parseHeaderPersonalDetails(
  headerLines: string[],
  warnings: string[],
): {
  firstName: string;
  lastName: string;
  jobTitle: string;
  email: string;
  phoneNumber: string;
  socialLinks: SocialLinkInputDto[];
} {
  const headerText = headerLines.join('\n');
  const email = (headerText.match(EMAIL_REGEX)?.[0] ?? '').trim();

  // Avoid matching year ranges as phone numbers
  const phoneCandidates = headerText.match(PHONE_REGEX) ?? [];
  const phoneNumber =
    phoneCandidates.find((candidate) => candidate.replace(/\D/g, '').length >= 7)?.trim() ?? '';

  const socialLinks = extractSocialLinks(headerText);

  let firstName = '';
  let lastName = '';
  let jobTitle = '';

  const cleanLines = headerLines
    .map((l) => l.trim())
    .filter(
      (l) =>
        l &&
        !/^(?:curriculum vitae|resume|cv)$/i.test(l),
    );

  for (const line of cleanLines) {
    if (!firstName) {
      const withoutContacts = line
        .replace(EMAIL_REGEX, '')
        .replace(URL_REGEX, '')
        .replace(PHONE_REGEX, '')
        .trim();

      if (withoutContacts && !/^(?:email|phone|tel|mobile|address|location)\s*:/i.test(withoutContacts)) {
        const parts = withoutContacts.split(/\s*[|–—]\s*/).filter(Boolean);
        const namePart = parts[0] ?? '';
        const nameWords = namePart.split(/\s+/).filter(Boolean);
        if (nameWords.length >= 1 && nameWords.length <= 5 && namePart.length <= 60) {
          firstName = nameWords[0];
          lastName = nameWords.slice(1).join(' ');
          if (parts[1] && !jobTitle) {
            jobTitle = parts[1].trim();
          }
          continue;
        }
      }
    }

    if (!jobTitle) {
      const explicitRole = /^(?:title|role|position)\s*:\s*(.+)$/i.exec(line);
      if (explicitRole) {
        jobTitle = explicitRole[1].trim();
        continue;
      }

      const hasContact = EMAIL_REGEX.test(line) || URL_REGEX.test(line) || PHONE_REGEX.test(line);
      EMAIL_REGEX.lastIndex = 0;
      URL_REGEX.lastIndex = 0;
      PHONE_REGEX.lastIndex = 0;

      if (!hasContact && line.length <= 80 && !/,\s*[A-Z]{2}\b/.test(line)) {
        jobTitle = line.replace(/\s*[|•·]\s*.*$/, '').trim();
      }
    }
  }

  if (!firstName && !email) {
    warnings.push('Could not confidently detect candidate name or email from header.');
  }

  return {
    firstName,
    lastName,
    jobTitle,
    email,
    phoneNumber,
    socialLinks,
  };
}

@Injectable()
export class HeuristicCvParser implements CvImportExtractor {
  extract(input: { text: string; filename?: string }): CvImportExtractResult {
    const warnings: string[] = [];
    const rawLines = (input.text || '').replace(/\r\n?/g, '\n').split('\n');

    const headerLines: string[] = [];
    const sections: ParsedSection[] = [];
    let activeSection: ParsedSection | null = null;
    let prevLineBlank = true;

    for (const line of rawLines) {
      const trimmed = line.trim();
      if (!trimmed) {
        prevLineBlank = true;
        if (activeSection) activeSection.lines.push('');
        continue;
      }

      const heading = classifyHeading(trimmed, prevLineBlank);
      prevLineBlank = false;
      if (heading) {
        activeSection = {
          kind: heading.kind,
          title: heading.title,
          lines: [],
        };
        sections.push(activeSection);
        continue;
      }

      if (activeSection) {
        activeSection.lines.push(trimmed);
      } else {
        headerLines.push(trimmed);
      }
    }

    const header = parseHeaderPersonalDetails(headerLines, warnings);
    const summaryParts: string[] = [];
    const workExperience: WorkExperienceInputDto[] = [];
    const education: EducationInputDto[] = [];
    const skills: SkillInputDto[] = [];
    const projects: ProjectInputDto[] = [];
    const socialLinks: SocialLinkInputDto[] = [...header.socialLinks];
    const seenUrls = new Set(socialLinks.map((s) => (s.link ?? '').toLowerCase()));
    const customSections: CustomSectionInputDto[] = [];

    for (const section of sections) {
      switch (section.kind) {
        case 'summary': {
          const text = section.lines.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
          if (text) summaryParts.push(text);
          break;
        }
        case 'experience': {
          workExperience.push(...parseWorkExperience(section.lines));
          break;
        }
        case 'education': {
          education.push(...parseEducation(section.lines));
          break;
        }
        case 'skills': {
          skills.push(...parseSkills(section.lines));
          break;
        }
        case 'projects': {
          projects.push(...parseProjects(section.lines));
          break;
        }
        case 'social': {
          for (const link of extractSocialLinks(section.lines.join('\n'))) {
            const key = (link.link ?? '').toLowerCase();
            if (!seenUrls.has(key)) {
              seenUrls.add(key);
              socialLinks.push(link);
            }
          }
          break;
        }
        case 'custom': {
          const content = normalizeDescriptionBullets(section.lines);
          if (content) {
            customSections.push({
              sectionTitle: section.title,
              sectionContent: content,
            });
          }
          break;
        }
      }
    }

    const fullName = [header.firstName, header.lastName].filter(Boolean).join(' ').trim();
    const title = fullName ? `${fullName} — Imported CV` : cleanStemTitle(input.filename);

    const draft: ExtractedCvDraft = {
      title,
      description: '',
      personalDetails: {
        jobTitle: header.jobTitle,
        firstName: header.firstName,
        lastName: header.lastName,
        email: header.email,
        phoneNumber: header.phoneNumber,
      },
      professionalSummary: {
        summary: summaryParts.join('\n\n'),
      },
      education,
      workExperience,
      socialLinks,
      skills,
      projects,
      customSections,
    };

    return {
      draft,
      parserEngine: 'heuristic',
      warnings,
    };
  }
}
