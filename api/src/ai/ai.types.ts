export type AiProviderId =
  | 'ollama'
  | 'agy'
  | 'claude'
  | 'codex'
  | 'gemini'
  | 'grok'
  | 'heuristic';

export type CliAiProviderId = 'agy' | 'claude' | 'codex' | 'gemini' | 'grok';

export interface DetectedOllamaModel {
  name: string;
  label?: string;
  sizeBytes?: number;
  parameterSize?: string;
}

export type DetectedAiModel = DetectedOllamaModel;

export interface AiConfig {
  provider: AiProviderId;
  ollamaUrl: string;
  ollamaModel: string;
  cliModel: string;
  timeoutMs: number;
  fallbackToHeuristic: boolean;
  updatedAt?: string;
}

export interface DetectedAiProvider {
  id: AiProviderId;
  label: string;
  kind: 'local-server' | 'cli' | 'offline';
  available: boolean;
  statusText: string;
  binaryPath?: string;
  version?: string;
  models?: DetectedAiModel[];
  installHint?: string;
  checkedAt?: string;
  needsAuth?: boolean;
}

export interface AiStudioStateResponse {
  config: AiConfig;
  providers: DetectedAiProvider[];
}

export interface AiTestRequest {
  provider?: AiProviderId;
  ollamaUrl?: string;
  ollamaModel?: string;
  cliModel?: string;
  timeoutMs?: number;
}

export interface AiTestResponse {
  ok: boolean;
  provider: AiProviderId;
  model?: string;
  latencyMs: number;
  preview?: string;
  error?: string;
}

export interface AiCompletionRequest {
  systemPrompt: string;
  userPrompt: string;
  jsonMode?: boolean;
  timeoutMs?: number;
}

export interface AiCompletionResult {
  text: string;
  provider: AiProviderId;
  model?: string;
  latencyMs: number;
}

export interface CliBinaryInfo {
  found: boolean;
  binaryPath?: string;
  version?: string;
}

export interface CliModelProbeResult {
  authenticated: boolean;
  models: DetectedAiModel[];
}

export interface CliCompletionInput {
  provider: CliAiProviderId;
  binaryPath: string;
  systemPrompt: string;
  userPrompt: string;
  model?: string;
  timeoutMs: number;
}

export interface CliRunner {
  detectCliBinary(command: string): Promise<CliBinaryInfo>;
  probeCliModels?(provider: CliAiProviderId, binaryPath: string): Promise<CliModelProbeResult>;
  runCliCompletion(input: CliCompletionInput): Promise<string>;
}

export type AiImproveSection =
  | 'summary'
  | 'workExperience'
  | 'project'
  | 'education'
  | 'customSection';

export type AiImproveMode = 'tighten' | 'impact' | 'ats' | 'custom';

export interface AiImproveContext {
  jobTitle?: string;
  employer?: string;
  projectName?: string;
  builtAt?: string;
  degree?: string;
  school?: string;
  sectionTitle?: string;
  targetRole?: string;
}

export interface AiImproveTextRequest {
  section: AiImproveSection;
  text: string;
  mode?: AiImproveMode;
  instruction?: string;
  context?: AiImproveContext;
}

export interface AiImproveTextResponse {
  originalText: string;
  improvedText: string;
  rationale: string;
  provider: AiProviderId;
  model?: string;
  latencyMs: number;
}
