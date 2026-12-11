import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const UserCollectionName = 'users';

/** Mongoose user record for multi-user authentication. */
@Schema({ timestamps: true, collection: UserCollectionName })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email!: string;

  @Prop({ default: '', trim: true })
  name!: string;

  @Prop({ required: true })
  passwordHash!: string;

  @Prop({ default: false })
  isManager!: boolean;
}

export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);
