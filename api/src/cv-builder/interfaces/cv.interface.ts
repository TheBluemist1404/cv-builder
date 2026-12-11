import { Types } from 'mongoose';

import {
  CustomSectionInputDto,
  CvStyleInputDto,
  EducationInputDto,
  PersonalDetailsInputDto,
  ProfessionalSummaryInputDto,
  ProjectInputDto,
  SkillInputDto,
  SocialLinkInputDto,
  WorkExperienceInputDto,
} from '../dtos/cv.dto';

export interface CreateCvInput {
  userId: Types.ObjectId;
  templateId: Types.ObjectId | string;
  title?: string;
  description?: string;
  thumbnailKey?: string;
  personalDetails?: PersonalDetailsInputDto;
  professionalSummary?: ProfessionalSummaryInputDto;
  education?: EducationInputDto[];
  workExperience?: WorkExperienceInputDto[];
  socialLinks?: SocialLinkInputDto[];
  skills?: SkillInputDto[];
  projects?: ProjectInputDto[];
  customSections?: CustomSectionInputDto[];
  style?: CvStyleInputDto;
}

export interface UpdateCvInput extends Partial<Omit<CreateCvInput, 'userId'>> {}
