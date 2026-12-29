type DateString = string;

export type PersonalDetailsType = {
  jobTitle: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
};

export type ProfessionalSummaryType = {
  summary: string;
};

export type EducationType = {
  id: string;
  school: string;
  degree: string;
  startDate: DateString;
  endDate: DateString | null;
  address: string;
  description: string;
};

export type WorkExperienceType = {
  id: string;
  jobTitle: string;
  employer: string;
  startDate: DateString;
  endDate: DateString | null;
  address: string;
  description: string;
};

export type SocialLinkType = {
  id: string;
  label: string;
  link: string;
};

export type SkillType = {
  id: string;
  skill: string;
  description: string;
};

export type ProjectType = {
  id: string;
  projectName: string;
  builtAt: string;
  startDate: DateString;
  endDate: DateString | null;
  description: string;
};

export type CustomSectionType = {
  id: string;
  sectionTitle: string;
  sectionContent: string;
};

export type CvPageMargin = 'compact' | 'normal' | 'spacious';

export type CvStyleType = {
  accentColor?: string;
  fontFamily?: string;
  pageMargin?: CvPageMargin | '';
};

export type CvType = {
  id: string;
  templateId: string;
  title: string;
  description: string;
  thumbnailKey?: string;
  photoKey?: string;
  style?: CvStyleType;
  createdAt?: string;
  updatedAt?: string;
  personalDetails: PersonalDetailsType;
  professionalSummary: ProfessionalSummaryType;
  education: EducationType[];
  workExperience: WorkExperienceType[];
  socialLinks: SocialLinkType[];
  skills: SkillType[];
  projects: ProjectType[];
  customSections: CustomSectionType[];
};

export type TemplateType = {
  id: string;
  name: string;
  description: string;
  template: string;
  tags: string[];
  supportsPhoto?: boolean;
  thumbnailKey?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type PaginatedResponse<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  tagCounts?: Record<string, number>;
};

export type AiProviderId =
  | 'ollama'
  | 'agy'
  | 'claude'
  | 'codex'
  | 'gemini'
  | 'grok'
  | 'heuristic';

export interface AiConfig {
  provider: AiProviderId;
  ollamaUrl: string;
  ollamaModel: string;
  cliModel: string;
  timeoutMs: number;
  fallbackToHeuristic: boolean;
  updatedAt?: string;
}

export interface DetectedOllamaModel {
  name: string;
  label?: string;
  sizeBytes?: number;
  parameterSize?: string;
}
export type DetectedAiModel = DetectedOllamaModel;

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

export type CvVersionSource =
  | 'manual'
  | 'auto'
  | 'ai-before-apply'
  | 'restore-backup';

export interface CvVersionSnapshot {
  templateId: string;
  title: string;
  description: string;
  style?: CvStyleType;
  personalDetails: PersonalDetailsType;
  professionalSummary: ProfessionalSummaryType;
  education: EducationType[];
  workExperience: WorkExperienceType[];
  socialLinks: SocialLinkType[];
  skills: SkillType[];
  projects: ProjectType[];
  customSections: CustomSectionType[];
}

export interface CvVersionType {
  id: string;
  cvId: string;
  versionNumber: number;
  label: string;
  source: CvVersionSource;
  snapshot: CvVersionSnapshot;
  createdAt: string;
}

export interface CvImportMeta {
  sourceFormat: string;
  textExtractor: string;
  parserEngine: AiProviderId;
  model?: string;
  warnings: string[];
}

export interface ImportCvResponse {
  cv: CvType;
  importMeta: CvImportMeta;
}
