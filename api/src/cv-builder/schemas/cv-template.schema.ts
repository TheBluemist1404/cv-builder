import { Schema, SchemaFactory, Prop } from '@nestjs/mongoose';
import { IsNotEmpty, IsString } from 'class-validator';
import { HydratedDocument, Types } from 'mongoose';

@Schema({ timestamps: true })
export class CVTemplate {
  @Prop({ required: true })
  @IsString()
  @IsNotEmpty()
  name: string;

  @Prop({ required: true })
  @IsString()
  @IsNotEmpty()
  description: string;

  @Prop({ required: true })
  @IsString()
  @IsNotEmpty()
  template: string;

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop({ type: Boolean, default: false })
  supportsPhoto: boolean;

  @Prop()
  thumbnailKey?: string;

  @Prop({ type: [{ type: Types.ObjectId, ref: 'User' }], default: [] })
  savedBy: Types.ObjectId[];

  @Prop({ type: Date, required: false })
  deletedAt?: Date;
}

export type CVTemplateDocument = HydratedDocument<CVTemplate>;
export const CVTemplateSchema = SchemaFactory.createForClass(CVTemplate);

CVTemplateSchema.index({ savedBy: 1, deletedAt: 1, updatedAt: -1 });
CVTemplateSchema.index({ deletedAt: 1, updatedAt: -1 });
