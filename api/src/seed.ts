import 'reflect-metadata';
import mongoose, { Types } from 'mongoose';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { mongoUri } from './database';
import { CVTemplateSchema } from './cv-builder/schemas/cv-template.schema';
import { CVTemplateCollectionName } from './constants';
import { LocalThumbnailStorage } from './local-storage';
import type { ThumbnailStorage } from './storage';

export const SEED_TEMPLATES = [
  ['technical-precision', '6970e7f360ca813431fafbcb'],
  ['modern-professional', '6970e7f360ca813431fafbcc'],
  ['creative-sidebar', '6970e7f360ca813431fafbcd'],
  ['executive-classic', '6970e7f360ca813431fafbce'],
  ['academic-research', '6970e7f360ca813431fafbcf'],
  ['harvard-resume', '6970e7f360ca813431fafbd0'],
] as const;

export interface SeedTemplateModel {
  updateOne(
    filter: Record<string, unknown>,
    update: Record<string, unknown>,
    options: Record<string, unknown>,
  ): Promise<unknown>;
}

export async function seedTemplates(
  model: SeedTemplateModel,
  storage: Pick<ThumbnailStorage, 'putObject'>,
  rootDir = join(__dirname, '../..'),
): Promise<number> {
  const now = new Date();

  for (const [name, id] of SEED_TEMPLATES) {
    const payloadPath = join(rootDir, 'templates/mongodb', `${name}.json`);
    const thumbnailPath = join(rootDir, 'templates/thumbnails', `${name}.jpg`);

    const [payloadRaw, thumbnailBytes] = await Promise.all([
      readFile(payloadPath, 'utf8'),
      readFile(thumbnailPath),
    ]);
    const payload = JSON.parse(payloadRaw) as Record<string, unknown>;
    const thumbnailKey = `cv-template-thumbnails/${id}/thumbnail`;

    await storage.putObject(thumbnailKey, 'image/jpeg', thumbnailBytes);

    await model.updateOne(
      { _id: new Types.ObjectId(id) },
      {
        $set: {
          ...payload,
          thumbnailKey,
          updatedAt: now,
        },
        $setOnInsert: {
          createdAt: now,
        },
      },
      { upsert: true, timestamps: false },
    );
  }

  return SEED_TEMPLATES.length;
}

async function seed() {
  await mongoose.connect(mongoUri);
  try {
    const model = mongoose.model(CVTemplateCollectionName, CVTemplateSchema);
    const storage = new LocalThumbnailStorage();
    const count = await seedTemplates(model, storage);
    console.log(`${count} CV templates and thumbnails are seeded.`);
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  void seed();
}
