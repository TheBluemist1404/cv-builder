import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

// Sub-schemas
@Schema({ _id: false })
export class PersonalDetails {
  @Prop()
  jobTitle: string;

  @Prop()
  firstName: string;

  @Prop()
  lastName: string;

  @Prop()
  email: string;

  @Prop()
  phoneNumber: string;
}

@Schema({ _id: false })
export class ProfessionalSummary {
  @Prop({ default: '' })
  summary: string;
}

@Schema()
export class Education {
  @Prop()
  school: string;

  @Prop()
  degree: string;

  @Prop()
  startDate: string;

  @Prop()
  endDate: string;

  @Prop()
  address: string;

  @Prop({ default: '' })
  description: string;
}

@Schema()
export class WorkExperience {
  @Prop()
  jobTitle: string;

  @Prop()
  employer: string;

  @Prop()
  startDate: string;

  @Prop()
  endDate: string;

  @Prop()
  address: string;

  @Prop({ default: '' })
  description: string;
}

@Schema()
export class SocialLink {
  @Prop()
  label: string;

  @Prop()
  link: string;
}

@Schema()
export class Skill {
  @Prop()
  skill: string;

  @Prop()
  description: string;
}

@Schema()
export class Project {
  @Prop()
  projectName: string;

  @Prop()
  builtAt: string;

  @Prop()
  startDate: string;

  @Prop()
  endDate: string;

  @Prop()
  description: string;
}

@Schema()
export class CustomSection {
  @Prop()
  sectionTitle: string;

  @Prop()
  sectionContent: string;
}

@Schema({ _id: false })
export class CvStyle {
  @Prop()
  accentColor?: string;

  @Prop()
  fontFamily?: string;

  @Prop()
  pageMargin?: string;
}

// Main CV Schema
@Schema({ timestamps: true })
export class CV {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  templateId: Types.ObjectId;

  @Prop({ default: '' })
  title: string;

  @Prop({ default: '' })
  description: string;

  @Prop()
  thumbnailKey?: string;

  @Prop()
  photoKey?: string;

  @Prop({ type: String, required: false })
  shareToken?: string;

  @Prop({ type: Date, required: false })
  sharedAt?: Date;

  @Prop({
    type: PersonalDetails,
    default: {
      jobTitle: '',
      firstName: '',
      lastName: '',
      email: '',
      phoneNumber: '',
    },
  })
  personalDetails: PersonalDetails;

  @Prop({ type: ProfessionalSummary, default: { summary: '' } })
  professionalSummary: ProfessionalSummary;

  @Prop({ type: [Education], default: [] })
  education: Education[];

  @Prop({ type: [WorkExperience], default: [] })
  workExperience: WorkExperience[];

  @Prop({ type: [SocialLink], default: [] })
  socialLinks: SocialLink[];

  @Prop({ type: [Skill], default: [] })
  skills: Skill[];

  @Prop({ type: [Project], default: [] })
  projects: Project[];

  @Prop({ type: [CustomSection], default: [] })
  customSections: CustomSection[];

  @Prop({ type: CvStyle, required: false })
  style?: CvStyle;

  @Prop({ type: Date, required: false })
  deletedAt?: Date;
}

export type CvDocument = HydratedDocument<CV>;
export const CVSchema = SchemaFactory.createForClass(CV);

// Indexes
CVSchema.index({ userId: 1, deletedAt: 1, updatedAt: -1 });
CVSchema.index({ shareToken: 1 }, { unique: true, sparse: true });
