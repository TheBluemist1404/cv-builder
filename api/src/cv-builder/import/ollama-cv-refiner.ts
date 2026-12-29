import { Injectable, Optional } from '@nestjs/common';
import type {
  CustomSectionInputDto,
  EducationInputDto,
  PersonalDetailsInputDto,
  ProjectInputDto,
  SkillInputDto,
  SocialLinkInputDto,
  WorkExperienceInputDto,
} from '../dtos';
import type {
  CvImportExtractResult,
  CvImportExtractor,
  CvImportMode,
  ExtractedCvDraft,
} from './cv-import.types';
import { normalizeCvDate, normalizeDescriptionBullets } from './date-and-text.utils';
import { HeuristicCvParser } from './heuristic-cv-parser';

const DEFAULT_OLLAMA_URL = 'http://127.0.0.1:11434';
const DEFAULT_OLLAMA_MODEL = 'qwen3:4b';
const TAGS_TIMEOUT_MS = 1500;
const CHAT_TIMEOUT_MS = 35_000;

export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export interface OllamaRefinerConfig {
  mode?: CvImportMode;
  ollamaUrl?: string;
  model?: string;
  fetchImpl?: FetchLike;
  tagsTimeoutMs?: number;
  chatTimeoutMs?: number;
}

function asString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

function asTextBlock(value: unknown): string {
  if (typeof value === 'string') return normalizeDescriptionBullets(value.split(/\r?\n/));
  if (Array.isArray(value)) {
    const lines = value.map((entry) => asString(entry)).filter(Boolean);
    return lines.length > 0 ? normalizeDescriptionBullets(lines) : '';
  }
  return asString(value);
}

function asCommaList(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) {
    return value.map((entry) => asString(entry)).filter(Boolean).join(', ');
  }
  return asString(value);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function sanitizeArray<T>(
  raw: unknown,
  mapper: (item: Record<string, unknown>) => T | null,
): T[] {
  if (!Array.isArray(raw)) return [];
  const results: T[] = [];
  for (const entry of raw) {
    if (!isPlainRecord(entry)) continue;
    const mapped = mapper(entry);
    if (mapped) results.push(mapped);
  }
  return results;
}

function modelMatches(candidate: string, target: string): boolean {
  const c = candidate.trim().toLowerCase();
  const t = target.trim().toLowerCase();
  if (!c || !t) return false;
  if (c === t) return true;
  if (t.includes(':')) {
    return c.startsWith(`${t}-`) || c.startsWith(`${t}_`);
  }
  return c.startsWith(`${t}:`);
}

export const CV_EXTRACTION_SYSTEM_PROMPT =
  'Extract structured CV data strictly as JSON with keys: title, description, personalDetails {jobTitle, firstName, lastName, email, phoneNumber}, professionalSummary {summary}, workExperience [{jobTitle, employer, startDate, endDate, address, description}], education [{school, degree, startDate, endDate, address, description}], skills [{skill, description}], projects [{projectName, builtAt, startDate, endDate, description}], socialLinks [{label, link}], customSections [{sectionTitle, sectionContent}]. RULES: (1) STRICT EXTRACTION ONLY — NEVER invent, paraphrase, summarize, or hallucinate text. If Summary, Education description, or any field is not explicitly present in the CV text, return "". (2) Copy organization, employer, school, project names, and bullet wording VERBATIM without truncating characters. (3) Keep items under the exact section they appear in (never move Projects into workExperience). (4) Format dates as YYYY-MM or YYYY-MM-DD and use "" for Present/Current. (5) All description, sectionContent, and summary fields must be single strings (never JSON arrays). Keep every bullet point on its own line prefixed with "- " separated by \\n, including Technology and Reference link bullets — never merge bullets into a paragraph. (6) Set title to "<Full Name> — <Job Title>" (or "<Full Name>") and description to "".';

export function stripJsonFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

export function sanitizeOllamaDraft(
  parsed: unknown,
  baseline: ExtractedCvDraft,
): ExtractedCvDraft | null {
  if (!isPlainRecord(parsed)) return null;

  const rawPersonal = isPlainRecord(parsed.personalDetails) ? parsed.personalDetails : {};
  const personalDetails: PersonalDetailsInputDto = {
    jobTitle: asString(rawPersonal.jobTitle) || baseline.personalDetails?.jobTitle || '',
    firstName: asString(rawPersonal.firstName) || baseline.personalDetails?.firstName || '',
    lastName: asString(rawPersonal.lastName) || baseline.personalDetails?.lastName || '',
    email: asString(rawPersonal.email) || baseline.personalDetails?.email || '',
    phoneNumber: asString(rawPersonal.phoneNumber) || baseline.personalDetails?.phoneNumber || '',
  };

  const rawSummary = isPlainRecord(parsed.professionalSummary)
    ? asTextBlock(parsed.professionalSummary.summary)
    : asTextBlock(parsed.professionalSummary);
  const summaryText = baseline.professionalSummary?.summary
    ? rawSummary || baseline.professionalSummary.summary
    : '';

  const education = sanitizeArray<EducationInputDto>(parsed.education, (item) => {
    const school = asString(item.school);
    const degree = asString(item.degree);
    const description = asTextBlock(item.description);
    if (!school && !degree && !description) return null;
    return {
      school,
      degree,
      startDate: normalizeCvDate(asString(item.startDate)),
      endDate: normalizeCvDate(asString(item.endDate)),
      address: asString(item.address),
      description,
    };
  });

  const workExperience = sanitizeArray<WorkExperienceInputDto>(parsed.workExperience, (item) => {
    const jobTitle = asString(item.jobTitle);
    const employer = asString(item.employer);
    const description = asTextBlock(item.description);
    if (!jobTitle && !employer && !description) return null;
    return {
      jobTitle,
      employer,
      startDate: normalizeCvDate(asString(item.startDate)),
      endDate: normalizeCvDate(asString(item.endDate)),
      address: asString(item.address),
      description,
    };
  });

  const socialLinks = sanitizeArray<SocialLinkInputDto>(parsed.socialLinks, (item) => {
    const rawLink = asString(item.link);
    if (!rawLink) return null;
    const link = /^https?:\/\//i.test(rawLink) ? rawLink : `https://${rawLink}`;
    return {
      label: asString(item.label) || 'Website',
      link,
    };
  });

  const skills = sanitizeArray<SkillInputDto>(parsed.skills, (item) => {
    const skill = asString(item.skill);
    if (!skill) return null;
    return {
      skill,
      description: asCommaList(item.description),
    };
  });

  const projects = sanitizeArray<ProjectInputDto>(parsed.projects, (item) => {
    const projectName = asString(item.projectName);
    const description = asTextBlock(item.description);
    if (!projectName && !description) return null;
    return {
      projectName,
      builtAt: asString(item.builtAt),
      startDate: normalizeCvDate(asString(item.startDate)),
      endDate: normalizeCvDate(asString(item.endDate)),
      description,
    };
  });

  const customSections = sanitizeArray<CustomSectionInputDto>(parsed.customSections, (item) => {
    const sectionTitle = asString(item.sectionTitle);
    const sectionContent = asTextBlock(item.sectionContent);
    if (!sectionTitle && !sectionContent) return null;
    return {
      sectionTitle: sectionTitle || 'Additional Information',
      sectionContent,
    };
  });

  const fullName = [personalDetails.firstName, personalDetails.lastName]
    .filter(Boolean)
    .join(' ')
    .trim();
  const rawTitle = asString(parsed.title);
  const title = rawTitle && rawTitle.toLowerCase() !== (personalDetails.jobTitle ?? '').toLowerCase()
    ? rawTitle
    : fullName && personalDetails.jobTitle
      ? `${fullName} — ${personalDetails.jobTitle}`
      : fullName || baseline.title || 'Imported CV';
  const rawDescription = asString(parsed.description);
  const description =
    rawDescription && rawDescription.toLowerCase() !== fullName.toLowerCase()
      ? rawDescription
      : '';

  return {
    title,
    description,
    personalDetails,
    professionalSummary: { summary: summaryText },
    education: education.length > 0 ? education : (baseline.education ?? []),
    workExperience: workExperience.length > 0 ? workExperience : (baseline.workExperience ?? []),
    socialLinks: socialLinks.length > 0 ? socialLinks : (baseline.socialLinks ?? []),
    skills: skills.length > 0 ? skills : (baseline.skills ?? []),
    projects: projects.length > 0 ? projects : (baseline.projects ?? []),
    customSections: customSections.length > 0 ? customSections : (baseline.customSections ?? []),
  };
}

export const sanitizeAiCvDraft = sanitizeOllamaDraft;

async function fetchWithTimeout(
  fetchImpl: FetchLike,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

@Injectable()
export class OllamaCvRefiner implements CvImportExtractor {
  private readonly heuristicParser: HeuristicCvParser;
  private readonly config: OllamaRefinerConfig;

  constructor(
    @Optional() heuristicParser?: HeuristicCvParser,
    @Optional() config?: OllamaRefinerConfig,
  ) {
    this.heuristicParser = heuristicParser ?? new HeuristicCvParser();
    this.config = config ?? {};
  }

  private resolveMode(override?: Partial<OllamaRefinerConfig>): CvImportMode {
    const raw = (override?.mode ?? this.config.mode ?? process.env.CV_IMPORT_EXTRACTOR ?? 'auto')
      .trim()
      .toLowerCase();
    if (raw === 'heuristic' || raw === 'ollama' || raw === 'auto') {
      return raw;
    }
    return 'auto';
  }

  private resolveUrl(override?: Partial<OllamaRefinerConfig>): string {
    return (override?.ollamaUrl ?? this.config.ollamaUrl ?? process.env.CV_IMPORT_OLLAMA_URL ?? DEFAULT_OLLAMA_URL)
      .trim()
      .replace(/\/+$/, '');
  }

  private resolveModel(override?: Partial<OllamaRefinerConfig>): string {
    return (override?.model ?? this.config.model ?? process.env.CV_IMPORT_OLLAMA_MODEL ?? DEFAULT_OLLAMA_MODEL).trim();
  }

  async extract(
    input: { text: string; filename?: string },
    override?: Partial<OllamaRefinerConfig>,
  ): Promise<CvImportExtractResult> {
    const baseline = this.heuristicParser.extract(input);
    const mode = this.resolveMode(override);

    if (mode === 'heuristic') {
      return baseline;
    }

    const fetchImpl: FetchLike = override?.fetchImpl ?? this.config.fetchImpl ?? globalThis.fetch;
    if (typeof fetchImpl !== 'function') {
      return {
        ...baseline,
        warnings: [...baseline.warnings, 'Fetch unavailable; used heuristic parser.'],
      };
    }

    const ollamaUrl = this.resolveUrl(override);
    const model = this.resolveModel(override);
    const tagsTimeout = override?.tagsTimeoutMs ?? this.config.tagsTimeoutMs ?? TAGS_TIMEOUT_MS;
    const chatTimeout = override?.chatTimeoutMs ?? this.config.chatTimeoutMs ?? CHAT_TIMEOUT_MS;

    try {
      const tagsRes = await fetchWithTimeout(
        fetchImpl,
        `${ollamaUrl}/api/tags`,
        { method: 'GET' },
        tagsTimeout,
      );
      if (!tagsRes.ok) {
        return {
          ...baseline,
          warnings: [
            ...baseline.warnings,
            `Ollama tags probe returned HTTP ${tagsRes.status}; used heuristic parser.`,
          ],
        };
      }

      const tagsJson = (await tagsRes.json()) as {
        models?: Array<{ name?: string; model?: string }>;
      };
      const models = Array.isArray(tagsJson?.models) ? tagsJson.models : [];
      const hasModel = models.some(
        (m) =>
          (typeof m.name === 'string' && modelMatches(m.name, model)) ||
          (typeof m.model === 'string' && modelMatches(m.model, model)),
      );

      if (!hasModel) {
        return {
          ...baseline,
          warnings: [
            ...baseline.warnings,
            `Ollama model "${model}" is not installed locally; used heuristic parser.`,
          ],
        };
      }

      const truncatedText = input.text.slice(0, 14_000);
      const chatRes = await fetchWithTimeout(
        fetchImpl,
        `${ollamaUrl}/api/chat`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            stream: false,
            format: 'json',
            think: false,
            options: { temperature: 0 },
            messages: [
              {
                role: 'system',
                content: CV_EXTRACTION_SYSTEM_PROMPT,
              },
              {
                role: 'user',
                content: `Refine this extracted CV text into JSON.\n\nCV TEXT:\n${truncatedText}`,
              },
            ],
          }),
        },
        chatTimeout,
      );

      if (!chatRes.ok) {
        return {
          ...baseline,
          warnings: [
            ...baseline.warnings,
            `Ollama chat request returned HTTP ${chatRes.status}; used heuristic parser.`,
          ],
        };
      }

      const chatJson = (await chatRes.json()) as {
        message?: { content?: string };
        response?: string;
      };
      const rawContent = chatJson?.message?.content ?? chatJson?.response ?? '';
      const parsedJson: unknown = JSON.parse(stripJsonFences(rawContent));
      const refined = sanitizeOllamaDraft(parsedJson, baseline.draft);

      if (!refined) {
        return {
          ...baseline,
          warnings: [
            ...baseline.warnings,
            'Ollama returned non-object JSON; used heuristic parser.',
          ],
        };
      }

      return {
        draft: refined,
        parserEngine: 'ollama',
        model,
        warnings: baseline.warnings,
      };
    } catch (error) {
      const reason =
        error instanceof Error && error.name === 'AbortError'
          ? 'timed out'
          : 'failed';
      return {
        ...baseline,
        warnings: [
          ...baseline.warnings,
          `Ollama refinement ${reason}; used heuristic parser.`,
        ],
      };
    }
  }
}
