import { Link } from '@tanstack/react-router';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Cpu,
  FileEdit,
  LayoutTemplate,
  Loader2,
  RefreshCw,
  Server,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import { toast } from 'react-toastify';

import {
  useAiStudioState,
  useTestAiConnection,
  useUpdateAiConfig,
} from '@/hooks/cv-builder';
import type {
  AiConfig,
  AiProviderId,
  AiTestResponse,
  DetectedAiProvider,
} from '@/types/cv-builder';
import { Navigation, SegmentedControl, Spinner } from '@/ui';

type StudioTab = 'ai-models' | 'templates' | 'draft-annotate';

const STUDIO_TABS = [
  { id: 'ai-models', label: 'AI Models' },
  { id: 'templates', label: 'Templates' },
  { id: 'draft-annotate', label: 'Draft & Annotate' },
];

const DEFAULT_AI_CONFIG: AiConfig = {
  provider: 'heuristic',
  ollamaUrl: 'http://127.0.0.1:11434',
  ollamaModel: '',
  cliModel: '',
  timeoutMs: 60_000,
  fallbackToHeuristic: true,
};

const TIMEOUT_OPTIONS = [
  { value: 30_000, label: '30s' },
  { value: 45_000, label: '45s' },
  { value: 60_000, label: '60s' },
  { value: 90_000, label: '90s' },
  { value: 120_000, label: '120s' },
];

const FALLBACK_PROVIDERS: DetectedAiProvider[] = [
  {
    id: 'ollama',
    label: 'Ollama (Local)',
    kind: 'local-server',
    available: false,
    statusText: 'Offline',
    models: [],
    installHint: 'Start the Ollama daemon locally at http://127.0.0.1:11434.',
  },
  {
    id: 'claude',
    label: 'Claude Code CLI',
    kind: 'cli',
    available: false,
    statusText: 'Not found',
    installHint: 'Install @anthropic-ai/claude-code and sign in via `claude`.',
  },
  {
    id: 'codex',
    label: 'Codex CLI',
    kind: 'cli',
    available: false,
    statusText: 'Not found',
    installHint: 'Install @openai/codex and sign in via `codex`.',
  },
  {
    id: 'gemini',
    label: 'Gemini CLI',
    kind: 'cli',
    available: false,
    statusText: 'Not found',
    installHint: 'Install @google/gemini-cli and sign in via `gemini`.',
  },
  {
    id: 'grok',
    label: 'Grok CLI',
    kind: 'cli',
    available: false,
    statusText: 'Not found',
    installHint: 'Install the Grok CLI and ensure `grok` is on your PATH.',
  },
  {
    id: 'heuristic',
    label: 'Rule-based only',
    kind: 'offline',
    available: true,
    statusText: 'Always ready',
  },
];

const PHASE_THREE_FEATURES = [
  {
    title: 'Inline Bullet Improver',
    description:
      'Rewrite experience bullets for clarity, measurable impact, and concise active voice inside the editor.',
  },
  {
    title: 'Job Description Tailoring',
    description:
      'Highlight keyword gaps against a target role and suggest focused adjustments without inventing experience.',
  },
  {
    title: 'CV Review & Critique',
    description:
      'Score section balance, readability, and formatting consistency with actionable fix suggestions.',
  },
  {
    title: 'Draft by Annotation',
    description:
      'Leave plain-language instructions directly on a section to draft or refine content in place.',
  },
];

function formatModelSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  const mb = bytes / (1024 * 1024);
  return `${Math.round(mb)} MB`;
}

function getProviderStatusLabel(provider: DetectedAiProvider): string {
  if (provider.kind === 'offline') return 'Always ready';
  if (provider.kind === 'local-server') {
    return provider.available ? 'Running' : 'Offline';
  }
  return provider.available ? 'Installed' : 'Not found';
}

function getProviderStatusBadgeClass(provider: DetectedAiProvider): string {
  if (provider.kind === 'offline') {
    return 'border-primary/25 bg-primary-white text-primary';
  }
  if (provider.available) {
    return 'border-green/30 bg-green/10 text-green';
  }
  return 'border-line bg-ground text-tertiary';
}

function ProviderIcon({
  kind,
  className = 'size-4',
}: {
  kind: DetectedAiProvider['kind'];
  className?: string;
}) {
  if (kind === 'local-server') {
    return <Server className={className} aria-hidden="true" />;
  }
  if (kind === 'cli') {
    return <Terminal className={className} aria-hidden="true" />;
  }
  return <Cpu className={className} aria-hidden="true" />;
}

function getActiveModelSummary(config: AiConfig): string {
  if (config.provider === 'heuristic') return 'Offline';
  if (config.provider === 'ollama') {
    return config.ollamaModel.trim() || 'No model selected';
  }
  return config.cliModel.trim() || 'CLI default';
}

export default function StudioPage() {
  const ollamaUrlId = useId();
  const ollamaModelId = useId();
  const cliModelId = useId();
  const timeoutId = useId();
  const fallbackId = useId();

  const [activeTab, setActiveTab] = useState<StudioTab>('ai-models');
  const [probeUrl, setProbeUrl] = useState<string | undefined>(undefined);
  const [draft, setDraft] = useState<AiConfig>(DEFAULT_AI_CONFIG);
  const [hasHydratedDraft, setHasHydratedDraft] = useState(false);
  const [testResult, setTestResult] = useState<AiTestResponse | null>(null);

  const {
    data: studioState,
    isPending,
    isFetching,
    isError,
    refetch,
  } = useAiStudioState(probeUrl);
  const updateConfigMutation = useUpdateAiConfig();
  const testConnectionMutation = useTestAiConnection();

  useEffect(() => {
    if (studioState?.config && !hasHydratedDraft) {
      setDraft(studioState.config);
      setHasHydratedDraft(true);
    }
  }, [hasHydratedDraft, studioState?.config]);

  const providers = useMemo(() => {
    if (studioState?.providers && studioState.providers.length > 0) {
      return studioState.providers;
    }
    return FALLBACK_PROVIDERS;
  }, [studioState?.providers]);

  const savedConfig = studioState?.config ?? DEFAULT_AI_CONFIG;
  const savedProviderMeta = providers.find(
    (item) => item.id === savedConfig.provider,
  );
  const selectedProviderMeta =
    providers.find((item) => item.id === draft.provider) ??
    FALLBACK_PROVIDERS.find((item) => item.id === draft.provider);

  const isDirty = Boolean(
    studioState?.config &&
      (draft.provider !== studioState.config.provider ||
        draft.ollamaUrl !== studioState.config.ollamaUrl ||
        draft.ollamaModel !== studioState.config.ollamaModel ||
        draft.cliModel !== studioState.config.cliModel ||
        draft.timeoutMs !== studioState.config.timeoutMs ||
        draft.fallbackToHeuristic !== studioState.config.fallbackToHeuristic),
  );

  const timeoutOptions = useMemo(() => {
    if (TIMEOUT_OPTIONS.some((opt) => opt.value === draft.timeoutMs)) {
      return TIMEOUT_OPTIONS;
    }
    const seconds = Math.max(1, Math.round(draft.timeoutMs / 1000));
    return [...TIMEOUT_OPTIONS, { value: draft.timeoutMs, label: `${seconds}s` }].sort(
      (a, b) => a.value - b.value,
    );
  }, [draft.timeoutMs]);

  function updateDraft(patch: Partial<AiConfig>) {
    setDraft((prev) => ({ ...prev, ...patch }));
    if (
      'provider' in patch ||
      'ollamaUrl' in patch ||
      'ollamaModel' in patch ||
      'cliModel' in patch
    ) {
      setTestResult(null);
    }
  }

  function handleSelectProvider(providerId: AiProviderId) {
    const providerMeta = providers.find((item) => item.id === providerId);
    const nextPatch: Partial<AiConfig> = { provider: providerId };
    if (
      providerId === 'ollama' &&
      !draft.ollamaModel.trim() &&
      providerMeta?.models?.[0]?.name
    ) {
      nextPatch.ollamaModel = providerMeta.models[0].name;
    }
    updateDraft(nextPatch);
  }

  function handleProbeOllamaUrl() {
    const trimmed = draft.ollamaUrl.trim() || DEFAULT_AI_CONFIG.ollamaUrl;
    if (probeUrl === trimmed) {
      void refetch();
      return;
    }
    setProbeUrl(trimmed);
  }

  async function handleTestConnection() {
    setTestResult(null);
    try {
      const result = await testConnectionMutation.mutateAsync({
        provider: draft.provider,
        ollamaUrl: draft.ollamaUrl.trim() || undefined,
        ollamaModel: draft.ollamaModel.trim() || undefined,
        cliModel: draft.cliModel.trim() || undefined,
        timeoutMs: draft.timeoutMs,
      });
      setTestResult(result);
    } catch (error) {
      const message =
        error instanceof Error && error.message.trim()
          ? error.message.trim()
          : 'Request failed. Check that the local server or CLI is reachable.';
      setTestResult({
        ok: false,
        provider: draft.provider,
        latencyMs: 0,
        error: message,
      });
    }
  }

  async function handleSaveSettings() {
    try {
      const payload: Partial<AiConfig> = {
        provider: draft.provider,
        ollamaUrl: draft.ollamaUrl.trim() || DEFAULT_AI_CONFIG.ollamaUrl,
        ollamaModel: draft.ollamaModel.trim(),
        cliModel: draft.cliModel.trim(),
        timeoutMs: draft.timeoutMs,
        fallbackToHeuristic: draft.fallbackToHeuristic,
      };
      const updated = await updateConfigMutation.mutateAsync(payload);
      const nextConfig =
        updated && 'config' in updated
          ? updated.config
          : (updated as unknown as AiConfig);
      if (nextConfig && 'provider' in nextConfig) {
        setDraft(nextConfig);
      }
      toast.success('AI settings saved');
    } catch {
      toast.error('Failed to save AI settings. Please try again.');
    }
  }

  const isBusy =
    updateConfigMutation.isPending || testConnectionMutation.isPending;

  return (
    <div className="min-h-screen bg-ground">
      <Navigation />

      <main className="mx-auto max-w-[1184px] px-7 pb-12 lg:px-12">
        <div className="pt-8 pb-5">
          <h1 className="text-[32px] font-semibold tracking-[-0.025em] text-primary">
            Studio
          </h1>
          <p className="mt-1 text-[15px] text-tertiary">
            Configure local AI models and upcoming CV creation tools.
          </p>
        </div>

        <SegmentedControl
          variant="primary"
          options={STUDIO_TABS}
          value={activeTab}
          onChange={(tab) => setActiveTab(tab as StudioTab)}
          ariaLabel="Studio sections"
        />

        {activeTab === 'ai-models' ? (
          <section aria-label="AI Models configuration" className="mt-6 space-y-5">
            {isPending && !studioState ? (
              <div className="flex min-h-[280px] items-center justify-center rounded-lg border border-line bg-white">
                <Spinner size="lg" />
              </div>
            ) : isError && !studioState ? (
              <div className="flex min-h-[220px] flex-col items-center justify-center rounded-lg border border-line bg-white px-6 py-10 text-center">
                <AlertCircle
                  className="size-6 text-red"
                  aria-hidden="true"
                />
                <h2 className="mt-2.5 text-base font-semibold text-primary">
                  Unable to load Studio configuration
                </h2>
                <p className="mt-1 max-w-md text-sm text-tertiary">
                  Check that the local backend service is running, then try again.
                </p>
                <button
                  type="button"
                  onClick={() => void refetch()}
                  className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  Retry
                </button>
              </div>
            ) : (
              <>
                {/* Active configuration banner */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-white px-5 py-4">
                  <div className="min-w-0 space-y-1">
                    <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-tertiary">
                      Active configuration
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-base font-semibold text-primary">
                        {savedProviderMeta?.label ?? savedConfig.provider}
                      </span>
                      <span className="rounded border border-line bg-ground px-2 py-0.5 font-mono text-xs text-default-text">
                        {getActiveModelSummary(savedConfig)}
                      </span>
                      {savedProviderMeta && (
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${getProviderStatusBadgeClass(
                            savedProviderMeta,
                          )}`}
                        >
                          <span
                            aria-hidden="true"
                            className={`size-1.5 rounded-full ${
                              savedProviderMeta.kind === 'offline'
                                ? 'bg-primary'
                                : savedProviderMeta.available
                                  ? 'bg-green'
                                  : 'bg-tertiary'
                            }`}
                          />
                          <span>{getProviderStatusLabel(savedProviderMeta)}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isFetching}
                    onClick={() => void refetch()}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-line bg-white px-3.5 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary hover:bg-primary-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`size-3.5 ${isFetching ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>Refresh status</span>
                  </button>
                </div>

                {/* Provider selector */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-sm font-semibold text-primary">
                      Provider
                    </h2>
                    <span className="font-mono text-xs text-tertiary">
                      Select a local model server, installed CLI, or offline parser
                    </span>
                  </div>

                  <div
                    role="radiogroup"
                    aria-label="AI provider"
                    className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    {providers.map((provider) => {
                      const isSelected = draft.provider === provider.id;
                      const statusLabel = getProviderStatusLabel(provider);
                      const detailLine =
                        provider.id === 'ollama' &&
                        provider.available &&
                        provider.models
                          ? `${provider.models.length} ${
                              provider.models.length === 1 ? 'model' : 'models'
                            } detected`
                          : provider.version
                            ? provider.version
                            : provider.statusText;

                      return (
                        <button
                          key={provider.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => handleSelectProvider(provider.id)}
                          className={`flex flex-col justify-between gap-3 rounded-lg border p-4 text-left transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                            isSelected
                              ? 'border-primary bg-primary-white ring-1 ring-primary'
                              : 'border-line bg-white hover:border-primary-light'
                          }`}
                        >
                          <div className="flex w-full items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`flex size-8 shrink-0 items-center justify-center rounded-md border ${
                                  isSelected
                                    ? 'border-primary/25 bg-white text-primary'
                                    : 'border-line bg-ground text-primary'
                                }`}
                              >
                                <ProviderIcon kind={provider.kind} />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-primary">
                                  {provider.label}
                                </p>
                                <p className="truncate font-mono text-[11px] text-tertiary">
                                  {detailLine}
                                </p>
                              </div>
                            </div>

                            <span
                              className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${getProviderStatusBadgeClass(
                                provider,
                              )}`}
                            >
                              {statusLabel}
                            </span>
                          </div>

                          {!provider.available && provider.installHint ? (
                            <p className="line-clamp-2 text-xs leading-relaxed text-tertiary">
                              {provider.installHint}
                            </p>
                          ) : (
                            <div className="flex items-center justify-between text-xs text-tertiary">
                              <span>
                                {provider.kind === 'offline'
                                  ? 'Zero external dependencies'
                                  : provider.kind === 'local-server'
                                    ? 'Local HTTP endpoint'
                                    : 'Local machine CLI'}
                              </span>
                              {isSelected && (
                                <span className="inline-flex items-center gap-1 font-medium text-primary">
                                  <Check className="size-3.5" aria-hidden="true" />
                                  <span>Selected</span>
                                </span>
                              )}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected provider settings card */}
                <div className="rounded-lg border border-line bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
                    <div>
                      <h2 className="text-base font-semibold text-primary">
                        {selectedProviderMeta?.label ?? draft.provider} settings
                      </h2>
                      <p className="mt-0.5 text-xs text-tertiary">
                        {draft.provider === 'heuristic'
                          ? 'Built-in deterministic CV extraction without external AI calls.'
                          : draft.provider === 'ollama'
                            ? 'Choose a pulled Ollama model and configure the local endpoint.'
                            : 'Uses the CLI tool already authenticated on this machine.'}
                      </p>
                    </div>
                  </div>

                  {draft.provider === 'ollama' ? (
                    <div className="mt-4 space-y-4">
                      <div>
                        <span className="text-[13px] font-semibold text-tertiary">
                          Detected local models
                        </span>
                        {selectedProviderMeta?.models &&
                        selectedProviderMeta.models.length > 0 ? (
                          <div
                            role="radiogroup"
                            aria-label="Detected Ollama models"
                            className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3"
                          >
                            {selectedProviderMeta.models.map((model) => {
                              const isModelSelected =
                                draft.ollamaModel === model.name;
                              const sizeLabel = formatModelSize(model.sizeBytes);
                              return (
                                <button
                                  key={model.name}
                                  type="button"
                                  role="radio"
                                  aria-checked={isModelSelected}
                                  onClick={() =>
                                    updateDraft({ ollamaModel: model.name })
                                  }
                                  className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-left transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                                    isModelSelected
                                      ? 'border-primary bg-primary-white ring-1 ring-primary'
                                      : 'border-line bg-ground/60 hover:border-primary-light hover:bg-white'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <p className="truncate font-mono text-xs font-semibold text-primary">
                                      {model.name}
                                    </p>
                                    {(model.parameterSize || sizeLabel) && (
                                      <p className="mt-0.5 font-mono text-[11px] text-tertiary">
                                        {[model.parameterSize, sizeLabel]
                                          .filter(Boolean)
                                          .join(' · ')}
                                      </p>
                                    )}
                                  </div>
                                  {isModelSelected && (
                                    <Check
                                      className="size-4 shrink-0 text-primary"
                                      aria-hidden="true"
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="mt-2 rounded-md border border-dashed border-line bg-ground px-3 py-2.5 text-xs text-tertiary">
                            No running Ollama models detected yet. Start Ollama or enter a model tag below.
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor={ollamaModelId}
                            className="block text-[13px] font-semibold text-tertiary"
                          >
                            Model name
                          </label>
                          <input
                            id={ollamaModelId}
                            type="text"
                            value={draft.ollamaModel}
                            onChange={(event) =>
                              updateDraft({ ollamaModel: event.target.value })
                            }
                            placeholder="e.g. llama3.2:latest or qwen2.5:7b"
                            className="mt-1.5 h-10 w-full rounded-md border border-line-strong bg-white px-3 font-mono text-sm text-default-text placeholder:text-placeholder transition-colors duration-150 ease-out hover:border-primary-light focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary-lighter/45"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={ollamaUrlId}
                            className="block text-[13px] font-semibold text-tertiary"
                          >
                            Ollama URL
                          </label>
                          <div className="mt-1.5 flex items-center gap-2">
                            <input
                              id={ollamaUrlId}
                              type="url"
                              value={draft.ollamaUrl}
                              onChange={(event) =>
                                updateDraft({ ollamaUrl: event.target.value })
                              }
                              placeholder="http://127.0.0.1:11434"
                              className="h-10 min-w-0 flex-1 rounded-md border border-line-strong bg-white px-3 font-mono text-sm text-default-text placeholder:text-placeholder transition-colors duration-150 ease-out hover:border-primary-light focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary-lighter/45"
                            />
                            <button
                              type="button"
                              disabled={isFetching}
                              onClick={handleProbeOllamaUrl}
                              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border border-line bg-white px-3 text-xs font-medium text-primary transition-colors duration-150 ease-out hover:border-primary hover:bg-primary-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
                            >
                              {isFetching && (
                                <Loader2
                                  className="size-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                              )}
                              <span>Probe URL</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : draft.provider === 'heuristic' ? (
                    <div className="mt-4 rounded-md border border-line bg-ground px-4 py-3.5 text-sm leading-relaxed text-default-text">
                      <p className="font-medium text-primary">
                        100% offline rule-based parsing
                      </p>
                      <p className="mt-1 text-xs text-tertiary">
                        CV import extracts sections, dates, contact links, and skills locally using deterministic rules—zero AI models, instant speed, and no external CLI required.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-4">
                      {selectedProviderMeta?.available ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-ground px-3.5 py-2.5">
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-primary">
                              CLI detected
                              {selectedProviderMeta.version
                                ? ` · ${selectedProviderMeta.version}`
                                : ''}
                            </p>
                            {selectedProviderMeta.binaryPath && (
                              <p className="mt-0.5 truncate font-mono text-[11px] text-tertiary">
                                {selectedProviderMeta.binaryPath}
                              </p>
                            )}
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-full border border-green/30 bg-green/10 px-2 py-0.5 text-[11px] font-medium text-green">
                            <Check className="size-3" aria-hidden="true" />
                            <span>Ready</span>
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-start gap-2.5 rounded-md border border-line bg-ground px-3.5 py-3 text-xs text-tertiary">
                          <Terminal
                            className="mt-0.5 size-4 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                          <div>
                            <p className="font-medium text-default-text">
                              CLI not detected on PATH
                            </p>
                            <p className="mt-0.5">
                              {selectedProviderMeta?.installHint ??
                                'Install and sign in to this CLI, then click Refresh status.'}
                            </p>
                          </div>
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor={cliModelId}
                          className="block text-[13px] font-semibold text-tertiary"
                        >
                          Model override (optional)
                        </label>
                        <input
                          id={cliModelId}
                          type="text"
                          value={draft.cliModel}
                          onChange={(event) =>
                            updateDraft({ cliModel: event.target.value })
                          }
                          placeholder="Leave empty for CLI default"
                          className="mt-1.5 h-10 w-full max-w-md rounded-md border border-line-strong bg-white px-3 font-mono text-sm text-default-text placeholder:text-placeholder transition-colors duration-150 ease-out hover:border-primary-light focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary-lighter/45"
                        />
                      </div>
                    </div>
                  )}

                  {draft.provider !== 'heuristic' && (
                    <div className="mt-5 grid grid-cols-1 gap-4 border-t border-line pt-4 sm:grid-cols-2 sm:items-end">
                      <div>
                        <label
                          htmlFor={timeoutId}
                          className="block text-[13px] font-semibold text-tertiary"
                        >
                          Request timeout
                        </label>
                        <select
                          id={timeoutId}
                          value={draft.timeoutMs}
                          onChange={(event) =>
                            updateDraft({
                              timeoutMs: Number(event.target.value),
                            })
                          }
                          className="mt-1.5 h-10 w-full max-w-[220px] rounded-md border border-line-strong bg-white px-3 text-sm text-default-text transition-colors duration-150 ease-out hover:border-primary-light focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary-lighter/45"
                        >
                          {timeoutOptions.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <label
                        htmlFor={fallbackId}
                        className="inline-flex cursor-pointer items-center gap-2.5 pb-2 text-sm text-default-text"
                      >
                        <input
                          id={fallbackId}
                          type="checkbox"
                          checked={draft.fallbackToHeuristic}
                          onChange={(event) =>
                            updateDraft({
                              fallbackToHeuristic: event.target.checked,
                            })
                          }
                          className="size-4 rounded border-line-strong text-primary focus:ring-2 focus:ring-primary"
                        />
                        <span>
                          Fall back to built-in rule-based parser if unavailable
                        </span>
                      </label>
                    </div>
                  )}

                  {testResult && (
                    <div
                      role={testResult.ok ? 'status' : 'alert'}
                      aria-live="polite"
                      className={`mt-4 flex items-start gap-2.5 rounded-md border px-3.5 py-2.5 text-xs ${
                        testResult.ok
                          ? 'border-green/35 bg-green/10 text-default-text'
                          : 'border-red/35 bg-red/10 text-default-text'
                      }`}
                    >
                      {testResult.ok ? (
                        <CheckCircle2
                          className="mt-0.5 size-4 shrink-0 text-green"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertCircle
                          className="mt-0.5 size-4 shrink-0 text-red"
                          aria-hidden="true"
                        />
                      )}
                      <span className="font-mono leading-relaxed">
                        {testResult.ok
                          ? `Connected in ${(testResult.latencyMs / 1000).toFixed(1)}s${
                              testResult.model
                                ? ` · Model: ${testResult.model}`
                                : ''
                            } · Response: ${testResult.preview || 'OK'}`
                          : `Could not connect: ${
                              testResult.error || 'Unknown error'
                            }`}
                      </span>
                    </div>
                  )}

                  {/* Footer action bar */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                    <p className="max-w-xl text-xs text-tertiary">
                      No API keys required — uses local models or CLIs already signed in on this machine. Applies immediately to CV import and future AI tools.
                    </p>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleTestConnection()}
                        className="inline-flex h-9 items-center gap-2 rounded-md border border-line bg-white px-4 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary hover:bg-primary-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {testConnectionMutation.isPending && (
                          <Loader2
                            className="size-4 animate-spin"
                            aria-hidden="true"
                          />
                        )}
                        <span>Test connection</span>
                      </button>

                      <button
                        type="button"
                        disabled={!isDirty || isBusy}
                        onClick={() => void handleSaveSettings()}
                        className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover active:bg-primary-darken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-btn-disabled disabled:text-tertiary"
                      >
                        {updateConfigMutation.isPending && (
                          <Loader2
                            className="size-4 animate-spin"
                            aria-hidden="true"
                          />
                        )}
                        <span>Save settings</span>
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>
        ) : activeTab === 'templates' ? (
          <section
            aria-label="Template Studio roadmap"
            className="mt-6 rounded-lg border border-line bg-white p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-2xl space-y-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-primary">
                  <LayoutTemplate className="size-3" aria-hidden="true" />
                  <span>Phase 2 · Planned</span>
                </span>
                <h2 className="text-xl font-semibold text-primary">
                  Template Studio
                </h2>
                <p className="text-sm leading-relaxed text-tertiary">
                  Author and customize reusable A4 CV templates directly inside Studio—with live layout editing, template metadata &amp; category tags, a photo support toggle, and automatic preview thumbnail generation.
                </p>
              </div>

              <Link
                to="/"
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-white px-4 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary hover:bg-primary-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                <span>Browse templates</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </section>
        ) : (
          <section
            aria-label="Draft and Annotate roadmap"
            className="mt-6 rounded-lg border border-line bg-white p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-2xl space-y-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-primary">
                  <Sparkles className="size-3" aria-hidden="true" />
                  <span>Phase 3 · Planned</span>
                </span>
                <h2 className="text-xl font-semibold text-primary">
                  Draft &amp; Annotate
                </h2>
                <p className="text-sm leading-relaxed text-tertiary">
                  Upcoming writing and review workflows powered by the local AI provider you configure under AI Models.
                </p>
              </div>

              <Link
                to="/my-cvs"
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-white px-4 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary hover:bg-primary-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                <span>Open My CVs</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {PHASE_THREE_FEATURES.map((feature) => (
                <div
                  key={feature.title}
                  className="rounded-lg border border-line bg-ground/60 p-4"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                    <FileEdit className="size-4 shrink-0" aria-hidden="true" />
                    <span>{feature.title}</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-tertiary">
                    {feature.description}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
