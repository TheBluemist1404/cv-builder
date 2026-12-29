import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

export const CV_VERSION_SOURCES = [
  'manual',
  'auto',
  'ai-before-apply',
  'restore-backup',
] as const;

export type CvVersionSource = (typeof CV_VERSION_SOURCES)[number];

export interface CvVersionSnapshot {
  templateId: string;
  title: string;
  description: string;
  style?: Record<string, unknown>;
  personalDetails: Record<string, unknown>;
  professionalSummary: Record<string, unknown>;
  education: Array<Record<string, unknown>>;
  workExperience: Array<Record<string, unknown>>;
  socialLinks: Array<Record<string, unknown>>;
  skills: Array<Record<string, unknown>>;
  projects: Array<Record<string, unknown>>;
  customSections: Array<Record<string, unknown>>;
}

@Schema({ timestamps: true })
export class CVVersion {
  @Prop({ type: Types.ObjectId, ref: 'CV', required: true })
  cvId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: Number, required: true })
  versionNumber: number;

  @Prop({ type: String, default: '' })
  label: string;

  @Prop({ type: String, default: 'manual', enum: CV_VERSION_SOURCES })
  source: CvVersionSource;

  @Prop({ type: SchemaTypes.Mixed, required: true })
  snapshot: CvVersionSnapshot;

  createdAt?: Date;
  updatedAt?: Date;
}

export type CvVersionDocument = HydratedDocument<CVVersion>;
export const CVVersionSchema = SchemaFactory.createForClass(CVVersion);

CVVersionSchema.index({ cvId: 1, userId: 1, createdAt: -1 });
CVVersionSchema.index({ cvId: 1, userId: 1, versionNumber: -1 });
