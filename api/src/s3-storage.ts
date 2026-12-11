import { BadRequestException } from '@nestjs/common';
import { createHash, createHmac } from 'node:crypto';
import type { ThumbnailStorage } from './storage';

const ALLOWED_FORMATS = ['image/jpeg', 'image/png', 'image/webp'] as const;
const EMPTY_PAYLOAD_HASH = sha256Hex('');

export interface S3ThumbnailStorageOptions {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBaseUrl?: string;
}

function sha256Hex(data: string | Buffer): string {
  return createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: string | Buffer, data: string): Buffer {
  return createHmac('sha256', key).update(data).digest();
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function formatAmzDate(now = new Date()): { amzDate: string; dateStamp: string } {
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return { amzDate, dateStamp: amzDate.slice(0, 8) };
}

/**
 * Zero-dependency S3 / Cloudflare R2 storage adapter using AWS SigV4.
 */
export class S3ThumbnailStorage implements ThumbnailStorage {
  private readonly endpoint: string;
  private readonly region: string;
  private readonly bucket: string;
  private readonly accessKeyId: string;
  private readonly secretAccessKey: string;
  private readonly publicBaseUrl?: string;

  constructor(options: S3ThumbnailStorageOptions) {
    this.endpoint = options.endpoint.trim().replace(/\/+$/, '');
    this.region = options.region.trim() || 'auto';
    this.bucket = options.bucket.trim();
    this.accessKeyId = options.accessKeyId.trim();
    this.secretAccessKey = options.secretAccessKey.trim();
    this.publicBaseUrl =
      options.publicBaseUrl?.trim().replace(/\/+$/, '') || undefined;
  }

  private encodeKey(key: string): string {
    return key
      .replace(/^\/+/, '')
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/');
  }

  private buildObjectUrl(key: string): URL {
    return new URL(
      `${this.endpoint}/${encodeURIComponent(this.bucket)}/${this.encodeKey(key)}`,
    );
  }

  private signingKey(dateStamp: string): Buffer {
    const kDate = hmacSha256(`AWS4${this.secretAccessKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, this.region);
    const kService = hmacSha256(kRegion, 's3');
    return hmacSha256(kService, 'aws4_request');
  }

  private assertAllowedContentType(contentType: string): void {
    if (!ALLOWED_FORMATS.includes(contentType as (typeof ALLOWED_FORMATS)[number])) {
      throw new BadRequestException();
    }
  }

  private presign(method: 'GET' | 'PUT', key: string, ttlSeconds: number): string {
    const url = this.buildObjectUrl(key);
    const { amzDate, dateStamp } = formatAmzDate();
    const credentialScope = `${dateStamp}/${this.region}/s3/aws4_request`;
    const expires = String(Math.max(1, Math.floor(ttlSeconds)));

    const queryParams: Array<[string, string]> = [
      ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
      ['X-Amz-Credential', `${this.accessKeyId}/${credentialScope}`],
      ['X-Amz-Date', amzDate],
      ['X-Amz-Expires', expires],
      ['X-Amz-SignedHeaders', 'host'],
    ];
    queryParams.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

    const canonicalQuery = queryParams
      .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
      .join('&');
    const canonicalRequest = [
      method,
      url.pathname,
      canonicalQuery,
      `host:${url.host}\n`,
      'host',
      'UNSIGNED-PAYLOAD',
    ].join('\n');

    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join('\n');

    const signature = createHmac('sha256', this.signingKey(dateStamp))
      .update(stringToSign)
      .digest('hex');

    return `${url.origin}${url.pathname}?${canonicalQuery}&X-Amz-Signature=${signature}`;
  }

  private signHeaders(
    method: 'HEAD' | 'PUT' | 'DELETE',
    url: URL,
    payloadHash: string,
    extraHeaders: Record<string, string> = {},
  ): Record<string, string> {
    const { amzDate, dateStamp } = formatAmzDate();
    const credentialScope = `${dateStamp}/${this.region}/s3/aws4_request`;

    const canonicalMap: Record<string, string> = {
      host: url.host,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
    };
    for (const [k, v] of Object.entries(extraHeaders)) {
      canonicalMap[k.toLowerCase()] = v.trim();
    }

    const sortedNames = Object.keys(canonicalMap).sort();
    const canonicalHeaders = sortedNames
      .map((name) => `${name}:${canonicalMap[name]}\n`)
      .join('');
    const signedHeaders = sortedNames.join(';');

    const canonicalRequest = [
      method,
      url.pathname,
      '',
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join('\n');

    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join('\n');

    const signature = createHmac('sha256', this.signingKey(dateStamp))
      .update(stringToSign)
      .digest('hex');

    return {
      ...extraHeaders,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      Authorization:
        `AWS4-HMAC-SHA256 Credential=${this.accessKeyId}/${credentialScope}, ` +
        `SignedHeaders=${signedHeaders}, Signature=${signature}`,
    };
  }

  async uploadUrl(
    key: string,
    contentType: string,
    ttlSeconds: number,
  ): Promise<string> {
    this.assertAllowedContentType(contentType);
    return this.presign('PUT', key, ttlSeconds);
  }

  async downloadUrl(key: string, ttlSeconds: number): Promise<string> {
    if (this.publicBaseUrl) {
      return `${this.publicBaseUrl}/${this.encodeKey(key)}`;
    }
    return this.presign('GET', key, ttlSeconds);
  }

  async exists(key: string): Promise<boolean> {
    const url = this.buildObjectUrl(key);
    const headers = this.signHeaders('HEAD', url, EMPTY_PAYLOAD_HASH);
    const res = await fetch(url.toString(), { method: 'HEAD', headers });
    if (res.ok) return true;
    if (res.status === 404) return false;
    throw new Error(`S3 HEAD failed with status ${res.status}`);
  }

  async putObject(
    key: string,
    contentType: string,
    bytes: Buffer,
  ): Promise<void> {
    this.assertAllowedContentType(contentType);
    if (!Buffer.isBuffer(bytes) || bytes.length === 0) {
      throw new BadRequestException();
    }

    const url = this.buildObjectUrl(key);
    const payloadHash = sha256Hex(bytes);
    const headers = this.signHeaders('PUT', url, payloadHash, {
      'Content-Type': contentType,
    });
    const res = await fetch(url.toString(), {
      method: 'PUT',
      headers,
      body: new Uint8Array(bytes),
    });
    if (!res.ok) {
      throw new Error(`S3 PUT failed with status ${res.status}`);
    }
  }

  async remove(key: string): Promise<void> {
    const url = this.buildObjectUrl(key);
    const headers = this.signHeaders('DELETE', url, EMPTY_PAYLOAD_HASH);
    const res = await fetch(url.toString(), { method: 'DELETE', headers });
    if (res.ok || res.status === 404) return;
    throw new Error(`S3 DELETE failed with status ${res.status}`);
  }
}
