import { PartialType } from '@nestjs/mapped-types';
import { ApiProperty } from '@nestjs/swagger';
import { Expose, Transform, Type } from 'class-transformer';
import { IsArray, IsBoolean, IsIn, IsMongoId, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { Types } from 'mongoose';

// Personal Details Response DTO
export class PersonalDetailsResponseDto {
  @ApiProperty({ description: 'Job title of the candidate' })
  @Expose()
  @IsOptional()
  @IsString()
  jobTitle: string;

  @ApiProperty({ description: 'First name of the candidate' })
  @Expose()
  @IsOptional()
  @IsString()
  firstName: string;

  @ApiProperty({ description: 'Last name of the candidate' })
  @Expose()
  @IsOptional()
  @IsString()
  lastName: string;

  @ApiProperty({ description: 'Email address of the candidate' })
  @Expose()
  @IsOptional()
  @IsString()
  email: string;

  @ApiProperty({ description: 'Phone number of the candidate' })
  @Expose()
  @IsOptional()
  @IsString()
  phoneNumber: string;
}

// Professional Summary Response DTO
export class ProfessionalSummaryResponseDto {
  @ApiProperty({ description: 'Professional summary or objective' })
  @Expose()
  @IsOptional()
  @IsString()
  summary: string;
}

// Education Response DTO
export class EducationResponseDto {
  @ApiProperty({ description: 'Unique identifier for the education entry', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  @Transform(({ obj }) => (<Types.ObjectId | undefined>obj._id)?.toString())
  id?: string;

  @ApiProperty({ description: 'Name of the school or university' })
  @Expose()
  @IsOptional()
  @IsString()
  school: string;

  @ApiProperty({ description: 'Degree or certification obtained' })
  @Expose()
  @IsOptional()
  @IsString()
  degree: string;

  @ApiProperty({ description: 'Start date of education' })
  @Expose()
  @IsOptional()
  @IsString()
  startDate: string;

  @ApiProperty({ description: 'End date of education' })
  @Expose()
  @IsOptional()
  @IsString()
  endDate: string;

  @ApiProperty({ description: 'Address of the school' })
  @Expose()
  @IsOptional()
  @IsString()
  address: string;

  @ApiProperty({ description: 'Additional description or achievements' })
  @Expose()
  @IsOptional()
  @IsString()
  description: string;
}

// Work Experience Response DTO
export class WorkExperienceResponseDto {
  @ApiProperty({ description: 'Unique identifier for the work experience entry', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  @Transform(({ obj }) => (<Types.ObjectId | undefined>obj._id)?.toString())
  id?: string;

  @ApiProperty({ description: 'Job title in this position' })
  @Expose()
  @IsOptional()
  @IsString()
  jobTitle: string;

  @ApiProperty({ description: 'Name of the employer or company' })
  @Expose()
  @IsOptional()
  @IsString()
  employer: string;

  @ApiProperty({ description: 'Start date of employment' })
  @Expose()
  @IsOptional()
  @IsString()
  startDate: string;

  @ApiProperty({ description: 'End date of employment' })
  @Expose()
  @IsOptional()
  @IsString()
  endDate: string;

  @ApiProperty({ description: 'Address of the workplace' })
  @Expose()
  @IsOptional()
  @IsString()
  address: string;

  @ApiProperty({ description: 'Description of responsibilities and achievements' })
  @Expose()
  @IsOptional()
  @IsString()
  description: string;
}

// Social Link Response DTO
export class SocialLinkResponseDto {
  @ApiProperty({ description: 'Unique identifier for the social link entry', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  @Transform(({ obj }) => (<Types.ObjectId | undefined>obj._id)?.toString())
  id?: string;

  @ApiProperty({ description: 'Label of the social link (e.g., LinkedIn, GitHub)' })
  @Expose()
  @IsOptional()
  @IsString()
  label: string;

  @ApiProperty({ description: 'URL of the social profile' })
  @Expose()
  @IsOptional()
  @IsString()
  link: string;
}

// Skill Response DTO
export class SkillResponseDto {
  @ApiProperty({ description: 'Unique identifier for the skill entry', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  @Transform(({ obj }) => (<Types.ObjectId | undefined>obj._id)?.toString())
  id?: string;

  @ApiProperty({ description: 'Name of the skill' })
  @Expose()
  @IsOptional()
  @IsString()
  skill: string;

  @ApiProperty({ description: 'Description or proficiency level of the skill' })
  @Expose()
  @IsOptional()
  @IsString()
  description: string;
}

// Project Response DTO
export class ProjectResponseDto {
  @ApiProperty({ description: 'Unique identifier for the project entry', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  @Transform(({ obj }) => (<Types.ObjectId | undefined>obj._id)?.toString())
  id?: string;

  @ApiProperty({ description: 'Name of the project' })
  @Expose()
  @IsOptional()
  @IsString()
  projectName: string;

  @ApiProperty({ description: 'Organization or platform where the project was built' })
  @Expose()
  @IsOptional()
  @IsString()
  builtAt: string;

  @ApiProperty({ description: 'Start date of the project' })
  @Expose()
  @IsOptional()
  @IsString()
  startDate: string;

  @ApiProperty({ description: 'End date of the project' })
  @Expose()
  @IsOptional()
  @IsString()
  endDate: string;

  @ApiProperty({ description: 'Description of the project and contributions' })
  @Expose()
  @IsOptional()
  @IsString()
  description: string;
}

// Custom Section Response DTO
export class CustomSectionResponseDto {
  @ApiProperty({ description: 'Unique identifier for the custom section', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  @Transform(({ obj }) => (<Types.ObjectId | undefined>obj._id)?.toString())
  id?: string;

  @ApiProperty({ description: 'Title of the custom section' })
  @Expose()
  @IsOptional()
  @IsString()
  sectionTitle: string;

  @ApiProperty({ description: 'Content of the custom section' })
  @Expose()
  @IsOptional()
  @IsString()
  sectionContent: string;
}

// Input DTOs for CV create/update payloads
export class PersonalDetailsInputDto {
  @ApiProperty({ description: 'Job title of the candidate', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  jobTitle?: string;

  @ApiProperty({ description: 'First name of the candidate', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiProperty({ description: 'Last name of the candidate', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  lastName?: string;

  @ApiProperty({ description: 'Email address of the candidate', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  email?: string;

  @ApiProperty({ description: 'Phone number of the candidate', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  phoneNumber?: string;
}

export class ProfessionalSummaryInputDto {
  @ApiProperty({ description: 'Professional summary or objective', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  summary?: string;
}

export class EducationInputDto {
  @ApiProperty({ description: 'Unique identifier for the education entry', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  id?: string;

  @ApiProperty({ description: 'Name of the school or university', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  school?: string;

  @ApiProperty({ description: 'Degree or certification obtained', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  degree?: string;

  @ApiProperty({ description: 'Start date of education', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiProperty({ description: 'End date of education', required: false, nullable: true })
  @Expose()
  @IsOptional()
  @IsString()
  endDate?: string | null;

  @ApiProperty({ description: 'Address of the school', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  address?: string;

  @ApiProperty({ description: 'Additional description or achievements', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  description?: string;
}

export class WorkExperienceInputDto {
  @ApiProperty({ description: 'Unique identifier for the work experience entry', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  id?: string;

  @ApiProperty({ description: 'Job title in this position', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  jobTitle?: string;

  @ApiProperty({ description: 'Name of the employer or company', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  employer?: string;

  @ApiProperty({ description: 'Start date of employment', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiProperty({ description: 'End date of employment', required: false, nullable: true })
  @Expose()
  @IsOptional()
  @IsString()
  endDate?: string | null;

  @ApiProperty({ description: 'Address of the workplace', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  address?: string;

  @ApiProperty({ description: 'Description of responsibilities and achievements', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  description?: string;
}

export class SocialLinkInputDto {
  @ApiProperty({ description: 'Unique identifier for the social link entry', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  id?: string;

  @ApiProperty({ description: 'Label of the social link (e.g., LinkedIn, GitHub)', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  label?: string;

  @ApiProperty({ description: 'URL of the social profile', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  link?: string;
}

export class SkillInputDto {
  @ApiProperty({ description: 'Unique identifier for the skill entry', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  id?: string;

  @ApiProperty({ description: 'Name of the skill', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  skill?: string;

  @ApiProperty({ description: 'Description or proficiency level of the skill', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  description?: string;
}

export class ProjectInputDto {
  @ApiProperty({ description: 'Unique identifier for the project entry', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  id?: string;

  @ApiProperty({ description: 'Name of the project', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  projectName?: string;

  @ApiProperty({ description: 'Organization or platform where the project was built', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  builtAt?: string;

  @ApiProperty({ description: 'Start date of the project', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiProperty({ description: 'End date of the project', required: false, nullable: true })
  @Expose()
  @IsOptional()
  @IsString()
  endDate?: string | null;

  @ApiProperty({ description: 'Description of the project and contributions', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  description?: string;
}

export class CustomSectionInputDto {
  @ApiProperty({ description: 'Unique identifier for the custom section', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  id?: string;

  @ApiProperty({ description: 'Title of the custom section', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  sectionTitle?: string;

  @ApiProperty({ description: 'Content of the custom section', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  sectionContent?: string;
}

export class CvStyleResponseDto {
  @ApiProperty({ description: 'Accent color hex code', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  accentColor?: string;

  @ApiProperty({ description: 'Font family name', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  fontFamily?: string;

  @ApiProperty({ description: 'Page margin preset', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  pageMargin?: string;
}

export class CvStyleInputDto {
  @ApiProperty({ description: 'Accent color hex code', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  @IsIn(['', '#0B2878', '#3454D1', '#0F766E', '#6F1D2B', '#C2415D', '#9A6B22', '#334155'])
  accentColor?: string;

  @ApiProperty({ description: 'Font family name', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  @IsIn(['', 'New Computer Modern', 'Libertinus Serif', 'DejaVu Sans Mono'])
  fontFamily?: string;

  @ApiProperty({ description: 'Page margin preset', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  @IsIn(['', 'compact', 'normal', 'spacious'])
  pageMargin?: string;
}

// CV Request DTO
export class CVRequestDto {
  @ApiProperty({ description: 'CV template ID used' })
  @Expose()
  @IsNotEmpty()
  @IsMongoId()
  templateId: string;

  @ApiProperty({ description: 'Title of the CV', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  title?: string;

  @ApiProperty({ description: 'Description of the CV', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ type: PersonalDetailsInputDto, description: 'Personal details of the candidate', required: false })
  @Expose()
  @IsOptional()
  @ValidateNested()
  @Type(() => PersonalDetailsInputDto)
  personalDetails?: PersonalDetailsInputDto;

  @ApiProperty({ type: ProfessionalSummaryInputDto, description: 'Professional summary section', required: false })
  @Expose()
  @IsOptional()
  @ValidateNested()
  @Type(() => ProfessionalSummaryInputDto)
  professionalSummary?: ProfessionalSummaryInputDto;

  @ApiProperty({ type: [EducationInputDto], description: 'Education history', required: false })
  @Expose()
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EducationInputDto)
  education?: EducationInputDto[];

  @ApiProperty({ type: [WorkExperienceInputDto], description: 'Work experience history', required: false })
  @Expose()
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WorkExperienceInputDto)
  workExperience?: WorkExperienceInputDto[];

  @ApiProperty({ type: [SocialLinkInputDto], description: 'Social media and professional links', required: false })
  @Expose()
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SocialLinkInputDto)
  socialLinks?: SocialLinkInputDto[];

  @ApiProperty({ type: [SkillInputDto], description: 'Professional skills', required: false })
  @Expose()
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SkillInputDto)
  skills?: SkillInputDto[];

  @ApiProperty({ type: [ProjectInputDto], description: 'Completed projects', required: false })
  @Expose()
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProjectInputDto)
  projects?: ProjectInputDto[];

  @ApiProperty({ type: [CustomSectionInputDto], description: 'User-defined CV sections', required: false })
  @Expose()
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CustomSectionInputDto)
  customSections?: CustomSectionInputDto[];

  @ApiProperty({ type: CvStyleInputDto, description: 'CV style overrides', required: false })
  @Expose()
  @IsOptional()
  @ValidateNested()
  @Type(() => CvStyleInputDto)
  style?: CvStyleInputDto;
}

export class CVCreateRequestDto extends CVRequestDto {}

export class CVUpdateRequestDto extends PartialType(CVRequestDto) {}

// CV Response DTO
export class CVResponseDto {
  @ApiProperty({ description: 'Unique identifier for the CV' })
  @Expose()
  @IsNotEmpty()
  @IsString()
  @Transform(({ obj }) => (<Types.ObjectId>obj._id).toString())
  id: string;

  @ApiProperty({ description: 'CV template ID used' })
  @Expose()
  @IsNotEmpty()
  @IsString()
  @Transform(({ obj }) => (<Types.ObjectId>obj.templateId).toString())
  templateId: string;

  @ApiProperty({ description: 'Title of the CV' })
  @Expose()
  @IsString()
  title: string;

  @ApiProperty({ description: 'Description of the CV' })
  @Expose()
  @IsString()
  description: string;

  @ApiProperty({ description: 'Object-storage key of the CV thumbnail', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  thumbnailKey?: string;

  @ApiProperty({ description: 'Object-storage key of the candidate profile photo', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  photoKey?: string;

  @ApiProperty({ description: 'Opaque token enabling share-to-clone access', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  shareToken?: string;

  @ApiProperty({ description: 'Timestamp when the current share link was enabled', required: false })
  @Expose()
  @IsOptional()
  sharedAt?: Date;

  @ApiProperty({ type: PersonalDetailsResponseDto, description: 'Personal details of the candidate' })
  @Expose()
  @Type(() => PersonalDetailsResponseDto)
  personalDetails: PersonalDetailsResponseDto;

  @ApiProperty({ type: ProfessionalSummaryResponseDto, description: 'Professional summary section' })
  @Expose()
  @Type(() => ProfessionalSummaryResponseDto)
  professionalSummary: ProfessionalSummaryResponseDto;

  @ApiProperty({ type: [EducationResponseDto], description: 'Education history' })
  @Expose()
  @Type(() => EducationResponseDto)
  education: EducationResponseDto[];

  @ApiProperty({ type: [WorkExperienceResponseDto], description: 'Work experience history' })
  @Expose()
  @Type(() => WorkExperienceResponseDto)
  workExperience: WorkExperienceResponseDto[];

  @ApiProperty({ type: [SocialLinkResponseDto], description: 'Social media and professional links' })
  @Expose()
  @Type(() => SocialLinkResponseDto)
  socialLinks: SocialLinkResponseDto[];

  @ApiProperty({ type: [SkillResponseDto], description: 'Professional skills' })
  @Expose()
  @Type(() => SkillResponseDto)
  skills: SkillResponseDto[];

  @ApiProperty({ type: [ProjectResponseDto], description: 'Completed projects' })
  @Expose()
  @Type(() => ProjectResponseDto)
  projects: ProjectResponseDto[];

  @ApiProperty({ type: [CustomSectionResponseDto], description: 'User-defined CV sections' })
  @Expose()
  @Type(() => CustomSectionResponseDto)
  customSections: CustomSectionResponseDto[];

  @ApiProperty({ type: CvStyleResponseDto, description: 'CV style overrides', required: false })
  @Expose()
  @IsOptional()
  @Type(() => CvStyleResponseDto)
  style?: CvStyleResponseDto;

  @ApiProperty({ description: 'Creation timestamp', required: false })
  @Expose()
  createdAt?: Date;

  @ApiProperty({ description: 'Last update timestamp', required: false })
  @Expose()
  updatedAt?: Date;
}

export class ShareEnableRequestDto {
  @ApiProperty({ description: 'Whether to rotate an existing share token', required: false })
  @Expose()
  @IsOptional()
  @IsBoolean()
  regenerate?: boolean;
}

export class ShareLinkResponseDto {
  @ApiProperty({ description: 'Opaque token identifying the shared CV' })
  @Expose()
  shareToken: string;

  @ApiProperty({ description: 'Timestamp when the share link was generated' })
  @Expose()
  sharedAt: Date;
}

export class SharePreviewResponseDto {
  @ApiProperty({ description: 'Title of the shared CV' })
  @Expose()
  title: string;

  @ApiProperty({ description: 'Description of the shared CV' })
  @Expose()
  description: string;

  @ApiProperty({ description: 'Short-lived preview thumbnail URL, if available', required: false })
  @Expose()
  thumbnailUrl?: string;

  @ApiProperty({ description: 'Timestamp when the share link was generated' })
  @Expose()
  sharedAt: Date;
}

export class CloneSharedCvRequestDto {
  @ApiProperty({ description: 'Optional title for the cloned CV copy', required: false })
  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string;
}
