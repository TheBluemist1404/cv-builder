import {
  BadGatewayException,
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { AiRuntimeService } from './ai-runtime.service';
import type {
  AiImproveContext,
  AiImproveMode,
  AiImproveSection,
  AiImproveTextRequest,
  AiImproveTextResponse,
} from './ai.types';

const DEFAULT_RATIONALE = 'Refined wording for clarity and impact.';
const UNUSABLE_RESPONSE_ERROR =
  'The selected AI model returned an unusable response. Try again or switch models in Studio.';

const SECTION_FORMAT_RULES: Record<AiImproveSection, string> = {
  summary:
    'Write 2-4 concise plain sentences (do not use bullets unless the original text already used bullets).',
  workExperience:
    'Preserve "- " bullet lines (one bullet per line) whenever the original uses bullets or multiple lines; plain text only.',
  project:
    'Preserve "- " bullet lines (one bullet per line) whenever the original uses bullets or multiple lines; plain text only.',
  education:
    'Preserve "- " bullet lines (one bullet per line) whenever the original uses bullets or multiple lines; plain text only.',
  customSection:
    'Preserve "- " bullet lines (one bullet per line) whenever the original uses bullets or multiple lines; plain text only.',
};

const MODE_GUIDANCE: Record<AiImproveMode, string> = {
  impact:
    'Lead bullets with strong action verbs and clarify ownership and real outcomes using only facts present in the original text.',
  tighten:
    'Remove fluff and redundancy while preserving every technical detail and fact.',
  ats:
    'Improve ATS scannability and natural keyword clarity without keyword stuffing or inventing tools.',
  custom:
    'Follow the user instruction closely while keeping every fact truthful and the formatting clean.',
};

const CONTEXT_LABELS: Array<[keyof AiImproveContext, string]> = [
  ['jobTitle', 'Job Title'],
  ['employer', 'Employer'],
  ['projectName', 'Project Name'],
  ['builtAt', 'Built At'],
  ['degree', 'Degree'],
  ['school', 'School'],
  ['sectionTitle', 'Section Title'],
  ['targetRole', 'Target Role'],
];

function extractBalancedJsonObject(source: string): string | null {
  const start = source.indexOf('{');
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < source.length; i += 1) {
    const ch = source[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return source.slice(start, i + 1);
      }
    }
  }

  return null;
}

function sanitizeImprovedText(raw: unknown): string {
  let joined = '';
  if (typeof raw === 'string') {
    joined = raw;
  } else if (Array.isArray(raw)) {
    joined = raw
      .filter((entry): entry is string => typeof entry === 'string')
      .map((entry) => entry.trim())
      .filter(Boolean)
      .join('\n');
  }

  return joined
    .replace(/\r\n?/g, '\n')
    .replace(/^([ \t]*)[•‣*]\s+/gm, '$1- ')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function sanitizeRationale(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_RATIONALE;
  const cleaned = raw.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || DEFAULT_RATIONALE;
}

export function parseImproveTextResponse(raw: string): {
  improvedText: string;
  rationale: string;
} {
  const trimmed = (raw ?? '').trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(unfenced);
  } catch {
    const candidate = extractBalancedJsonObject(unfenced);
    if (!candidate) {
      throw new BadGatewayException(UNUSABLE_RESPONSE_ERROR);
    }
    try {
      parsed = JSON.parse(candidate);
    } catch {
      throw new BadGatewayException(UNUSABLE_RESPONSE_ERROR);
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new BadGatewayException(UNUSABLE_RESPONSE_ERROR);
  }

  const record = parsed as Record<string, unknown>;
  const improvedText = sanitizeImprovedText(record.improvedText);
  if (!improvedText) {
    throw new BadGatewayException(UNUSABLE_RESPONSE_ERROR);
  }

  return {
    improvedText,
    rationale: sanitizeRationale(record.rationale),
  };
}

function buildUserPrompt(
  section: AiImproveSection,
  mode: AiImproveMode,
  originalText: string,
  instruction?: string,
  context?: AiImproveContext,
): string {
  const parts: string[] = [
    `Section: ${section}`,
    `Mode: ${mode} — ${MODE_GUIDANCE[mode]}`,
    `Format requirement: ${SECTION_FORMAT_RULES[section]}`,
  ];

  if (context) {
    const contextLines = CONTEXT_LABELS
      .map(([key, label]) => {
        const val = typeof context[key] === 'string' ? context[key].trim() : '';
        return val ? `- ${label}: ${val}` : '';
      })
      .filter(Boolean);
    if (contextLines.length > 0) {
      parts.push(`Entry context:\n${contextLines.join('\n')}`);
    }
  }

  const trimmedInstruction = instruction?.trim();
  if (trimmedInstruction) {
    parts.push(`User instruction: ${trimmedInstruction}`);
  }

  parts.push(`Original text:\n${originalText}`);
  return parts.join('\n\n');
}

@Injectable()
export class AiAssistantService {
  constructor(private readonly aiRuntimeService: AiRuntimeService) {}

  async improveText(request: AiImproveTextRequest): Promise<AiImproveTextResponse> {
    const originalText = (request.text ?? '').replace(/\r\n?/g, '\n').trim();
    if (!originalText) {
      throw new BadRequestException('Add some text first before asking AI to improve it.');
    }

    const config = await this.aiRuntimeService.getConfig();
    if (config.provider === 'heuristic') {
      throw new BadRequestException(
        'Select an AI model in Studio to use AI writing assistance. Rule-based offline mode cannot rewrite text.',
      );
    }

    const mode: AiImproveMode = request.mode ?? 'impact';
    const trimmedInstruction = request.instruction?.trim();
    if (mode === 'custom' && !trimmedInstruction) {
      throw new BadRequestException('Enter a short instruction for custom mode.');
    }

    const systemPrompt = [
      'You are an expert CV writing assistant. Return strictly JSON matching {"improvedText": "...", "rationale": "..."}.',
      'STRICT ANTI-HALLUCINATION RULES:',
      '(1) NEVER invent metrics, numbers, percentages, employers, job titles, dates, degrees, or technologies that are not present in the original text or entry context.',
      '(2) Keep all facts 100% truthful to the input.',
      '(3) Output plain text only inside improvedText: no markdown bold/underline (**text**, __text__), no headings, and use "- " (not "•" or "*") for bullet lines.',
      '(4) rationale must be one brief plain sentence explaining the wording improvement.',
    ].join('\n');

    const userPrompt = buildUserPrompt(
      request.section,
      mode,
      originalText,
      trimmedInstruction,
      request.context,
    );

    let result;
    try {
      result = await this.aiRuntimeService.complete({
        systemPrompt,
        userPrompt,
        jsonMode: true,
      });
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof BadGatewayException) {
        throw error;
      }
      if (error instanceof Error && error.name === 'AbortError') {
        throw new BadGatewayException(
          'AI request timed out. Try again or switch to a faster model in Studio.',
        );
      }
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'AI writing request failed.';
      throw new BadGatewayException(message);
    }

    const { improvedText, rationale } = parseImproveTextResponse(result.text);

    return {
      originalText,
      improvedText,
      rationale,
      provider: result.provider,
      ...(result.model ? { model: result.model } : {}),
      latencyMs: result.latencyMs,
    };
  }
}
