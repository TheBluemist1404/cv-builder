import {
  BadRequestException,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AppSettingCollectionName } from '../constants';
import type { AppSettingDocument } from './ai-config.schema';
import type { UpdateAiConfigDto } from './ai.dto';
import type {
  AiCompletionRequest,
  AiCompletionResult,
  AiConfig,
  AiProviderId,
  AiStudioStateResponse,
  AiTestRequest,
  AiTestResponse,
  CliAiProviderId,
  CliRunner,
  DetectedAiProvider,
  DetectedOllamaModel,
} from './ai.types';
import { defaultCliRunner } from './cli-runner';

export const AI_FETCH_IMPL = Symbol('AI_FETCH_IMPL');
export const AI_CLI_RUNNER = Symbol('AI_CLI_RUNNER');

const AI_CONFIG_KEY = 'ai_config';
const DEFAULT_OLLAMA_URL = 'http://127.0.0.1:11434';
const DEFAULT_OLLAMA_MODEL = 'qwen3:4b';
const DEFAULT_TIMEOUT_MS = 45_000;
const TAGS_PROBE_TIMEOUT_MS = 1500;
const TEST_MAX_TIMEOUT_MS = 30_000;

export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

interface CliProviderMeta {
  id: CliAiProviderId;
  command: string;
  label: string;
  installHint: string;
}

const CLI_PROVIDERS: readonly CliProviderMeta[] = [
  {
    id: 'claude',
    command: 'claude',
    label: 'Claude Code CLI',
    installHint: 'npm i -g @anthropic-ai/claude-code',
  },
  {
    id: 'codex',
    command: 'codex',
    label: 'Codex CLI',
    installHint: 'npm i -g @openai/codex',
  },
  {
    id: 'gemini',
    command: 'gemini',
    label: 'Gemini CLI',
    installHint: 'npm i -g @google/gemini-cli',
  },
  {
    id: 'grok',
    command: 'grok',
    label: 'Grok CLI',
    installHint: 'Install grok CLI and ensure "grok" is on PATH',
  },
];

function isCliProvider(provider: AiProviderId): provider is CliAiProviderId {
  return (
    provider === 'claude' ||
    provider === 'codex' ||
    provider === 'gemini' ||
    provider === 'grok'
  );
}

export function validateOllamaUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new BadRequestException('Invalid Ollama URL.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new BadRequestException('Ollama URL must use http:// or https://.');
  }

  return trimmed.replace(/\/+$/, '');
}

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

function clampTimeout(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(180_000, Math.max(5_000, Math.round(value)));
}

@Injectable()
export class AiRuntimeService {
  private readonly fetchImpl: FetchLike;
  private readonly cliRunner: CliRunner;

  constructor(
    @InjectModel(AppSettingCollectionName)
    private readonly appSettingModel: Model<AppSettingDocument>,
    @Optional() @Inject(AI_FETCH_IMPL) fetchImpl?: FetchLike,
    @Optional() @Inject(AI_CLI_RUNNER) cliRunner?: CliRunner,
  ) {
    this.fetchImpl = fetchImpl ?? globalThis.fetch;
    this.cliRunner = cliRunner ?? defaultCliRunner;
  }

  getEnvDefaults(): AiConfig {
    const rawEnvUrl = process.env.CV_IMPORT_OLLAMA_URL?.trim();
    let ollamaUrl = DEFAULT_OLLAMA_URL;
    if (rawEnvUrl) {
      try {
        ollamaUrl = validateOllamaUrl(rawEnvUrl);
      } catch {
        ollamaUrl = DEFAULT_OLLAMA_URL;
      }
    }

    return {
      provider: process.env.CV_IMPORT_EXTRACTOR === 'heuristic' ? 'heuristic' : 'ollama',
      ollamaUrl,
      ollamaModel: process.env.CV_IMPORT_OLLAMA_MODEL?.trim() || DEFAULT_OLLAMA_MODEL,
      cliModel: '',
      timeoutMs: DEFAULT_TIMEOUT_MS,
      fallbackToHeuristic: true,
    };
  }

  private normalizeDocToConfig(doc: Partial<AppSettingDocument> | null | undefined): AiConfig {
    const defaults = this.getEnvDefaults();
    let ollamaUrl = defaults.ollamaUrl;
    if (typeof doc?.ollamaUrl === 'string' && doc.ollamaUrl.trim()) {
      try {
        ollamaUrl = validateOllamaUrl(doc.ollamaUrl);
      } catch {
        ollamaUrl = defaults.ollamaUrl;
      }
    }

    return {
      provider: doc?.provider ?? defaults.provider,
      ollamaUrl,
      ollamaModel:
        typeof doc?.ollamaModel === 'string' && doc.ollamaModel.trim()
          ? doc.ollamaModel.trim()
          : defaults.ollamaModel,
      cliModel: typeof doc?.cliModel === 'string' ? doc.cliModel.trim() : defaults.cliModel,
      timeoutMs: clampTimeout(doc?.timeoutMs, defaults.timeoutMs),
      fallbackToHeuristic:
        typeof doc?.fallbackToHeuristic === 'boolean'
          ? doc.fallbackToHeuristic
          : defaults.fallbackToHeuristic,
      ...(doc?.updatedAt ? { updatedAt: new Date(doc.updatedAt).toISOString() } : {}),
    };
  }

  async getConfig(): Promise<AiConfig> {
    const doc = await this.appSettingModel.findOne({ key: AI_CONFIG_KEY }).exec();
    return this.normalizeDocToConfig(doc);
  }

  async updateConfig(patch: UpdateAiConfigDto): Promise<AiConfig> {
    const current = await this.getConfig();
    const nextUrl =
      patch.ollamaUrl !== undefined
        ? validateOllamaUrl(patch.ollamaUrl)
        : current.ollamaUrl;

    const nextConfig: AiConfig = {
      provider: patch.provider ?? current.provider,
      ollamaUrl: nextUrl,
      ollamaModel:
        patch.ollamaModel !== undefined
          ? patch.ollamaModel.trim() || DEFAULT_OLLAMA_MODEL
          : current.ollamaModel,
      cliModel:
        patch.cliModel !== undefined ? patch.cliModel.trim() : current.cliModel,
      timeoutMs:
        patch.timeoutMs !== undefined
          ? clampTimeout(patch.timeoutMs, current.timeoutMs)
          : current.timeoutMs,
      fallbackToHeuristic:
        patch.fallbackToHeuristic !== undefined
          ? patch.fallbackToHeuristic
          : current.fallbackToHeuristic,
    };

    const saved = await this.appSettingModel
      .findOneAndUpdate(
        { key: AI_CONFIG_KEY },
        {
          $set: {
            key: AI_CONFIG_KEY,
            ...nextConfig,
          },
        },
        { upsert: true, new: true, runValidators: true },
      )
      .exec();

    return this.normalizeDocToConfig(saved ?? nextConfig);
  }

  async getStudioState(ollamaUrlOverride?: string): Promise<AiStudioStateResponse> {
    const config = await this.getConfig();
    const targetUrl =
      ollamaUrlOverride && ollamaUrlOverride.trim()
        ? validateOllamaUrl(ollamaUrlOverride)
        : config.ollamaUrl;
    const providers = await this.detectProviders(targetUrl);
    return { config, providers };
  }

  private async probeOllama(ollamaUrl: string): Promise<DetectedAiProvider> {
    const base: DetectedAiProvider = {
      id: 'ollama',
      label: 'Ollama (Local)',
      kind: 'local-server',
      available: false,
      statusText: 'Offline',
      installHint: 'Install Ollama and run "ollama serve" (https://ollama.com)',
    };

    if (typeof this.fetchImpl !== 'function') {
      return base;
    }

    try {
      const response = await fetchWithTimeout(
        this.fetchImpl,
        `${ollamaUrl}/api/tags`,
        { method: 'GET' },
        TAGS_PROBE_TIMEOUT_MS,
      );
      if (!response.ok) {
        return { ...base, statusText: `Offline (HTTP ${response.status})` };
      }

      const json = (await response.json()) as {
        models?: Array<{
          name?: string;
          size?: number;
          details?: { parameter_size?: string };
        }>;
      };
      const models: DetectedOllamaModel[] = Array.isArray(json?.models)
        ? json.models
            .filter((entry): entry is NonNullable<typeof entry> & { name: string } =>
              typeof entry?.name === 'string' && entry.name.trim().length > 0,
            )
            .map((entry) => ({
              name: entry.name.trim(),
              ...(typeof entry.size === 'number' ? { sizeBytes: entry.size } : {}),
              ...(typeof entry.details?.parameter_size === 'string'
                ? { parameterSize: entry.details.parameter_size }
                : {}),
            }))
        : [];

      return {
        id: 'ollama',
        label: 'Ollama (Local)',
        kind: 'local-server',
        available: true,
        statusText: 'Running',
        models,
      };
    } catch {
      return base;
    }
  }

  async detectProviders(ollamaUrlOverride?: string): Promise<DetectedAiProvider[]> {
    const targetUrl =
      ollamaUrlOverride && ollamaUrlOverride.trim()
        ? validateOllamaUrl(ollamaUrlOverride)
        : (await this.getConfig()).ollamaUrl;

    const [ollamaProvider, ...cliProviders] = await Promise.all([
      this.probeOllama(targetUrl),
      ...CLI_PROVIDERS.map(async (meta): Promise<DetectedAiProvider> => {
        const info = await this.cliRunner.detectCliBinary(meta.command);
        if (info.found) {
          return {
            id: meta.id,
            label: meta.label,
            kind: 'cli',
            available: true,
            statusText: 'Installed',
            ...(info.binaryPath ? { binaryPath: info.binaryPath } : {}),
            ...(info.version ? { version: info.version } : {}),
          };
        }
        return {
          id: meta.id,
          label: meta.label,
          kind: 'cli',
          available: false,
          statusText: 'Not found',
          installHint: meta.installHint,
        };
      }),
    ]);

    const heuristicProvider: DetectedAiProvider = {
      id: 'heuristic',
      label: 'Rule-based only',
      kind: 'offline',
      available: true,
      statusText: 'Always ready',
    };

    return [ollamaProvider, ...cliProviders, heuristicProvider];
  }

  private resolveEffectiveConfig(base: AiConfig, override?: Partial<AiConfig>): AiConfig {
    return {
      provider: override?.provider ?? base.provider,
      ollamaUrl:
        override?.ollamaUrl !== undefined && override.ollamaUrl.trim()
          ? validateOllamaUrl(override.ollamaUrl)
          : base.ollamaUrl,
      ollamaModel:
        override?.ollamaModel !== undefined && override.ollamaModel.trim()
          ? override.ollamaModel.trim()
          : base.ollamaModel,
      cliModel:
        override?.cliModel !== undefined ? override.cliModel.trim() : base.cliModel,
      timeoutMs: clampTimeout(override?.timeoutMs, base.timeoutMs),
      fallbackToHeuristic:
        override?.fallbackToHeuristic !== undefined
          ? override.fallbackToHeuristic
          : base.fallbackToHeuristic,
    };
  }

  async complete(
    request: AiCompletionRequest,
    override?: Partial<AiConfig>,
  ): Promise<AiCompletionResult> {
    const base = await this.getConfig();
    const effective = this.resolveEffectiveConfig(base, override);
    const timeoutMs = clampTimeout(request.timeoutMs, effective.timeoutMs);
    const startedAt = Date.now();

    if (effective.provider === 'heuristic') {
      throw new BadRequestException('Heuristic mode does not support LLM completion.');
    }

    if (effective.provider === 'ollama') {
      if (typeof this.fetchImpl !== 'function') {
        throw new Error('Fetch implementation is unavailable for Ollama requests.');
      }

      const response = await fetchWithTimeout(
        this.fetchImpl,
        `${effective.ollamaUrl}/api/chat`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: effective.ollamaModel,
            stream: false,
            think: false,
            ...(request.jsonMode ? { format: 'json' } : {}),
            options: { temperature: 0 },
            messages: [
              { role: 'system', content: request.systemPrompt },
              { role: 'user', content: request.userPrompt },
            ],
          }),
        },
        timeoutMs,
      );

      if (!response.ok) {
        throw new Error(`Ollama returned HTTP ${response.status}.`);
      }

      const json = (await response.json()) as {
        message?: { content?: string };
        response?: string;
      };
      const text = (json?.message?.content ?? json?.response ?? '').trim();
      if (!text) {
        throw new Error('Ollama returned an empty response.');
      }

      return {
        text,
        provider: 'ollama',
        model: effective.ollamaModel,
        latencyMs: Date.now() - startedAt,
      };
    }

    if (isCliProvider(effective.provider)) {
      const meta = CLI_PROVIDERS.find((item) => item.id === effective.provider);
      const command = meta?.command ?? effective.provider;
      const detected = await this.cliRunner.detectCliBinary(command);
      if (!detected.found || !detected.binaryPath) {
        throw new Error(`"${command}" CLI binary was not found on PATH.`);
      }

      const model = effective.cliModel || undefined;
      const text = await this.cliRunner.runCliCompletion({
        provider: effective.provider,
        binaryPath: detected.binaryPath,
        systemPrompt: request.systemPrompt,
        userPrompt: request.userPrompt,
        model,
        timeoutMs,
      });

      return {
        text,
        provider: effective.provider,
        ...(model ? { model } : {}),
        latencyMs: Date.now() - startedAt,
      };
    }

    throw new BadRequestException(`Unsupported AI provider "${String(effective.provider)}".`);
  }

  async testConnection(override?: AiTestRequest): Promise<AiTestResponse> {
    const base = await this.getConfig();
    const effective = this.resolveEffectiveConfig(base, override);

    if (effective.provider === 'heuristic') {
      return {
        ok: true,
        provider: 'heuristic',
        latencyMs: 0,
        preview: 'Built-in rule-based extractor is ready (offline).',
      };
    }

    const startedAt = Date.now();
    const configuredModel =
      effective.provider === 'ollama'
        ? effective.ollamaModel
        : effective.cliModel || undefined;

    try {
      const result = await this.complete(
        {
          systemPrompt: 'You are a connectivity test. Respond strictly as JSON.',
          userPrompt: 'Return {"status":"OK"}',
          jsonMode: true,
          timeoutMs: Math.min(effective.timeoutMs, TEST_MAX_TIMEOUT_MS),
        },
        effective,
      );

      let preview = result.text.slice(0, 120);
      try {
        const parsed = JSON.parse(result.text) as { status?: unknown };
        if (parsed && typeof parsed.status === 'string' && parsed.status.trim()) {
          preview = parsed.status.trim();
        }
      } catch {
        // Keep raw truncated preview for non-JSON CLI replies
      }

      return {
        ok: true,
        provider: effective.provider,
        ...(result.model ? { model: result.model } : {}),
        latencyMs: result.latencyMs,
        preview,
      };
    } catch (error) {
      const message =
        error instanceof Error
          ? error.name === 'AbortError'
            ? 'Connection timed out.'
            : error.message
          : 'AI provider connection failed.';
      return {
        ok: false,
        provider: effective.provider,
        ...(configuredModel ? { model: configuredModel } : {}),
        latencyMs: Date.now() - startedAt,
        error: message,
      };
    }
  }
}
