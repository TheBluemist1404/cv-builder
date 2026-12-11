import type {
  CustomSectionType,
  CvType,
  EducationType,
  PersonalDetailsType,
  ProfessionalSummaryType,
  ProjectType,
  SkillType,
  SocialLinkType,
  WorkExperienceType,
} from '../../types/cv-builder';

export const DEFAULT_TEMPLATE_ID = '6970e7f360ca813431fafbcb';

export const EMPTY_PERSONAL_DETAILS: PersonalDetailsType = {
  jobTitle: '',
  firstName: '',
  lastName: '',
  email: '',
  phoneNumber: '',
};

export const EMPTY_PROFESSIONAL_SUMMARY: ProfessionalSummaryType = {
  summary: '',
};

export const EMPTY_EDUCATION: EducationType = {
  id: '',
  school: '',
  degree: '',
  startDate: '',
  endDate: '',
  address: '',
  description: '',
};

export const EMPTY_WORK_EXPERIENCE: WorkExperienceType = {
  id: '',
  jobTitle: '',
  employer: '',
  startDate: '',
  endDate: '',
  address: '',
  description: '',
};

export const EMPTY_SKILL: SkillType = {
  id: '',
  skill: '',
  description: '',
};

export const EMPTY_SOCIAL_LINK: SocialLinkType = {
  id: '',
  label: '',
  link: '',
};

export const EMPTY_PROJECT: ProjectType = {
  id: '',
  projectName: '',
  builtAt: '',
  startDate: '',
  endDate: '',
  description: '',
};

export const EMPTY_CUSTOM_SECTION: CustomSectionType = {
  id: '',
  sectionTitle: '',
  sectionContent: '',
};

export function createEmptyPersonalDetails(): PersonalDetailsType {
  return { ...EMPTY_PERSONAL_DETAILS };
}

export function createEmptyProfessionalSummary(): ProfessionalSummaryType {
  return { ...EMPTY_PROFESSIONAL_SUMMARY };
}

export function createEmptyEducation(): EducationType {
  return { ...EMPTY_EDUCATION, id: crypto.randomUUID() };
}

export function createEmptyWorkExperience(): WorkExperienceType {
  return { ...EMPTY_WORK_EXPERIENCE, id: crypto.randomUUID() };
}

export function createEmptySkill(): SkillType {
  return { ...EMPTY_SKILL, id: crypto.randomUUID() };
}

export function createEmptySocialLink(): SocialLinkType {
  return { ...EMPTY_SOCIAL_LINK, id: crypto.randomUUID() };
}

export function createEmptyProject(): ProjectType {
  return { ...EMPTY_PROJECT, id: crypto.randomUUID() };
}

export function createEmptyCustomSection(): CustomSectionType {
  return { ...EMPTY_CUSTOM_SECTION, id: crypto.randomUUID() };
}

export function createEmptyCv(id: string): CvType {
  return {
    id,
    templateId: DEFAULT_TEMPLATE_ID,
    title: '',
    description: '',
    personalDetails: createEmptyPersonalDetails(),
    professionalSummary: createEmptyProfessionalSummary(),
    education: [],
    workExperience: [],
    socialLinks: [],
    skills: [],
    projects: [],
    customSections: [],
  };
}
