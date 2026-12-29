import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import type { AiProviderId } from './ai.types';

@Schema({ timestamps: true })
export class AppSetting {
  @Prop({ type: String, required: true, unique: true })
  key: string;

  @Prop({ type: String, required: true, default: 'ollama' })
  provider: AiProviderId;

  @Prop({ type: String, required: true, default: 'http://127.0.0.1:11434' })
  ollamaUrl: string;

  @Prop({ type: String, required: true, default: 'qwen3:4b' })
  ollamaModel: string;

  @Prop({ type: String, default: '' })
  cliModel: string;

  @Prop({ type: Number, default: 45000 })
  timeoutMs: number;

  @Prop({ type: Boolean, default: true })
  fallbackToHeuristic: boolean;

  createdAt?: Date;
  updatedAt?: Date;
}

export type AppSettingDocument = HydratedDocument<AppSetting>;
export const AppSettingSchema = SchemaFactory.createForClass(AppSetting);
