import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { access, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { ThumbnailStorage } from './storage';

const formats = ['image/jpeg', 'image/png', 'image/webp'];

function deriveSigningSecret(): Buffer {
  const secret = process.env.STORAGE_SIGNING_SECRET?.trim()
    ? process.env.STORAGE_SIGNING_SECRET
    : process.env.AUTH_SECRET?.trim()
      ? process.env.AUTH_SECRET
      : '';
  return secret
    ? createHash('sha256').update(secret).digest()
    : randomBytes(32);
}

// File names are hashes of object keys. The first byte records the image format.
@Injectable()
export class LocalThumbnailStorage implements ThumbnailStorage {
  private readonly secret = deriveSigningSecret();
  private readonly directory = resolve(process.env.THUMBNAIL_DIR || join(__dirname, '../.local/thumbnails'));

  private id(key: string) { return createHash('sha256').update(key).digest('hex'); }
  private signature(method: string, id: string, expires: string, format: string) {
    return createHmac('sha256', this.secret).update([method, id, expires, format].join('/')).digest('hex');
  }
  private url(method: string, key: string, ttl: number, format: string) {
    const id = this.id(key);
    const expires = String(Math.floor(Date.now() / 1000) + ttl);
    const query = new URLSearchParams({ expires, format, signature: this.signature(method, id, expires, format) });
    return '/v1/local-thumbnails/' + id + '?' + query.toString();
  }
  async uploadUrl(key: string, contentType: string, ttl: number) {
    if (!formats.includes(contentType)) throw new BadRequestException();
    return this.url('PUT', key, ttl, contentType);
  }
  async downloadUrl(key: string, ttl: number) { return this.url('GET', key, ttl, ''); }
  async exists(key: string) {
    try {
      await access(join(this.directory, this.id(key)));
      return true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
      throw error;
    }
  }
  async putObject(key: string, contentType: string, bytes: Buffer) {
    await this.put(this.id(key), contentType, bytes);
  }
  async remove(key: string) { await rm(join(this.directory, this.id(key)), { force: true }); }

  verify(method: string, id: string, expires: string, format: string, signature: string) {
    if (!/^[a-f0-9]{64}$/.test(id) || !/^\d+$/.test(expires) || !/^[a-f0-9]{64}$/.test(signature)
      || Number(expires) <= Date.now() / 1000 || typeof format !== 'string') throw new ForbiddenException();
    const expected = this.signature(method, id, expires, format);
    if (!timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) throw new ForbiddenException();
  }
  async put(id: string, format: string, bytes: Buffer) {
    const type = formats.indexOf(format);
    if (type === -1 || !Buffer.isBuffer(bytes) || !bytes.length) throw new BadRequestException();
    await mkdir(this.directory, { recursive: true });
    const temporary = join(this.directory, randomUUID() + '.tmp');
    try {
      await writeFile(temporary, Buffer.concat([Buffer.from([type]), bytes]));
      await rename(temporary, join(this.directory, id));
    } finally { await rm(temporary, { force: true }); }
  }
  async get(id: string) {
    try {
      const data = await readFile(join(this.directory, id));
      return { contentType: formats[data[0]], bytes: data.subarray(1) };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw new NotFoundException();
      throw error;
    }
  }
}
