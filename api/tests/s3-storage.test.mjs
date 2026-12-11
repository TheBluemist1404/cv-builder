import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { BadRequestException, ForbiddenException } = require('@nestjs/common');
const { LocalThumbnailStorage } = require('../dist/local-storage.js');
const { S3ThumbnailStorage } = require('../dist/s3-storage.js');
const {
  isS3Configured,
  createThumbnailStorage,
} = require('../dist/storage-factory.js');

function computeExpectedPresignSignature({
  method,
  url,
  secretAccessKey,
  region,
}) {
  const parsed = new URL(url);
  const amzDate = parsed.searchParams.get('X-Amz-Date');
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;

  const pairs = [];
  for (const [k, v] of parsed.searchParams.entries()) {
    if (k !== 'X-Amz-Signature') {
      pairs.push([k, v]);
    }
  }
  pairs.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const canonicalQuery = pairs
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

  const canonicalRequest = [
    method,
    parsed.pathname,
    canonicalQuery,
    `host:${parsed.host}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const canonicalHash = createHash('sha256')
    .update(canonicalRequest)
    .digest('hex');
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    canonicalHash,
  ].join('\n');

  const kDate = createHmac('sha256', `AWS4${secretAccessKey}`)
    .update(dateStamp)
    .digest();
  const kRegion = createHmac('sha256', kDate).update(region).digest();
  const kService = createHmac('sha256', kRegion).update('s3').digest();
  const kSigning = createHmac('sha256', kService)
    .update('aws4_request')
    .digest();

  return createHmac('sha256', kSigning).update(stringToSign).digest('hex');
}

function parseLocalSignedPath(signedPath) {
  const parsed = new URL(signedPath, 'http://localhost');
  const id = parsed.pathname.split('/').pop();
  return {
    id,
    expires: parsed.searchParams.get('expires') ?? '',
    format: parsed.searchParams.get('format') ?? '',
    signature: parsed.searchParams.get('signature') ?? '',
  };
}

test('LocalThumbnailStorage persists HMAC signing across instances when STORAGE_SIGNING_SECRET or AUTH_SECRET is set', async () => {
  const prevStorageSecret = process.env.STORAGE_SIGNING_SECRET;
  const prevAuthSecret = process.env.AUTH_SECRET;

  try {
    // 1. STORAGE_SIGNING_SECRET only
    process.env.STORAGE_SIGNING_SECRET = 'storage-secret-value';
    delete process.env.AUTH_SECRET;

    const s1 = new LocalThumbnailStorage();
    const s2 = new LocalThumbnailStorage();
    const putTicket = parseLocalSignedPath(
      await s1.uploadUrl('cv-thumbnails/u1/c1/thumbnail', 'image/png', 120),
    );
    const getTicket = parseLocalSignedPath(
      await s1.downloadUrl('cv-thumbnails/u1/c1/thumbnail', 120),
    );

    assert.doesNotThrow(() =>
      s2.verify(
        'PUT',
        putTicket.id,
        putTicket.expires,
        putTicket.format,
        putTicket.signature,
      ),
    );
    assert.doesNotThrow(() =>
      s2.verify(
        'GET',
        getTicket.id,
        getTicket.expires,
        getTicket.format,
        getTicket.signature,
      ),
    );

    // 2. Fallback to AUTH_SECRET when STORAGE_SIGNING_SECRET is empty
    process.env.STORAGE_SIGNING_SECRET = '   ';
    process.env.AUTH_SECRET = 'auth-secret-value';

    const a1 = new LocalThumbnailStorage();
    const a2 = new LocalThumbnailStorage();
    const authTicket = parseLocalSignedPath(
      await a1.uploadUrl('cv-thumbnails/u1/c1/thumbnail', 'image/jpeg', 120),
    );
    assert.doesNotThrow(() =>
      a2.verify(
        'PUT',
        authTicket.id,
        authTicket.expires,
        authTicket.format,
        authTicket.signature,
      ),
    );

    // 3. STORAGE_SIGNING_SECRET takes precedence over AUTH_SECRET
    process.env.STORAGE_SIGNING_SECRET = 'primary-storage-secret';
    process.env.AUTH_SECRET = 'auth-secret-value';
    const p1 = new LocalThumbnailStorage();
    const pTicket = parseLocalSignedPath(
      await p1.uploadUrl('cv-thumbnails/u1/c1/thumbnail', 'image/webp', 120),
    );
    assert.throws(
      () =>
        a2.verify(
          'PUT',
          pTicket.id,
          pTicket.expires,
          pTicket.format,
          pTicket.signature,
        ),
      ForbiddenException,
    );

    // 4. Random ephemeral secret when neither env var is set
    delete process.env.STORAGE_SIGNING_SECRET;
    delete process.env.AUTH_SECRET;
    const r1 = new LocalThumbnailStorage();
    const r2 = new LocalThumbnailStorage();
    const rTicket = parseLocalSignedPath(
      await r1.uploadUrl('cv-thumbnails/u1/c1/thumbnail', 'image/jpeg', 120),
    );
    assert.throws(
      () =>
        r2.verify(
          'PUT',
          rTicket.id,
          rTicket.expires,
          rTicket.format,
          rTicket.signature,
        ),
      ForbiddenException,
    );
  } finally {
    if (prevStorageSecret === undefined) {
      delete process.env.STORAGE_SIGNING_SECRET;
    } else {
      process.env.STORAGE_SIGNING_SECRET = prevStorageSecret;
    }
    if (prevAuthSecret === undefined) {
      delete process.env.AUTH_SECRET;
    } else {
      process.env.AUTH_SECRET = prevAuthSecret;
    }
  }
});

test('isS3Configured and createThumbnailStorage select storage adapter from environment', async () => {
  assert.equal(isS3Configured({}), false);
  assert.equal(
    isS3Configured({
      S3_BUCKET: 'bucket',
      S3_ACCESS_KEY_ID: 'key',
      S3_SECRET_ACCESS_KEY: 'secret',
      S3_ENDPOINT: '   ',
    }),
    false,
  );
  assert.equal(
    isS3Configured({
      S3_BUCKET: 'bucket',
      S3_ACCESS_KEY_ID: 'key',
      S3_SECRET_ACCESS_KEY: 'secret',
    }),
    false,
  );

  const validEnv = {
    S3_BUCKET: 'my-bucket',
    S3_ACCESS_KEY_ID: 'AKIAEXAMPLE',
    S3_SECRET_ACCESS_KEY: 'secret-key',
    S3_ENDPOINT: 'https://acc123.r2.cloudflarestorage.com',
  };
  assert.equal(isS3Configured(validEnv), true);

  const local = createThumbnailStorage({});
  assert.ok(local instanceof LocalThumbnailStorage);

  const s3DefaultRegion = createThumbnailStorage(validEnv);
  assert.ok(s3DefaultRegion instanceof S3ThumbnailStorage);
  const uploadUrl = await s3DefaultRegion.uploadUrl(
    'cv-thumbnails/u1/c1/thumbnail',
    'image/jpeg',
    300,
  );
  const parsed = new URL(uploadUrl);
  assert.match(
    parsed.searchParams.get('X-Amz-Credential') ?? '',
    /^AKIAEXAMPLE\/\d{8}\/auto\/s3\/aws4_request$/,
  );

  const s3Public = createThumbnailStorage({
    ...validEnv,
    S3_REGION: 'us-east-1',
    S3_PUBLIC_BASE_URL: 'https://cdn.example.com/',
  });
  assert.ok(s3Public instanceof S3ThumbnailStorage);
  assert.equal(
    await s3Public.downloadUrl('cv-thumbnails/u1/c1/thumbnail', 300),
    'https://cdn.example.com/cv-thumbnails/u1/c1/thumbnail',
  );
});

test('S3ThumbnailStorage.uploadUrl and downloadUrl produce valid SigV4 presigned URLs and honor publicBaseUrl', async () => {
  const storage = new S3ThumbnailStorage({
    endpoint: 'https://acc123.r2.cloudflarestorage.com/',
    region: 'auto',
    bucket: 'cv-assets',
    accessKeyId: 'test-access-key',
    secretAccessKey: 'test-secret-key',
  });

  await assert.rejects(
    storage.uploadUrl('cv-thumbnails/u1/c1/thumbnail', 'image/gif', 300),
    BadRequestException,
  );

  const key = 'cv-thumbnails/user 1/cv-1/thumbnail';
  const putUrl = await storage.uploadUrl(key, 'image/webp', 600);
  const parsedPut = new URL(putUrl);

  assert.equal(parsedPut.origin, 'https://acc123.r2.cloudflarestorage.com');
  assert.equal(
    parsedPut.pathname,
    '/cv-assets/cv-thumbnails/user%201/cv-1/thumbnail',
  );
  assert.equal(parsedPut.searchParams.get('X-Amz-Algorithm'), 'AWS4-HMAC-SHA256');
  assert.equal(parsedPut.searchParams.get('X-Amz-Expires'), '600');
  assert.equal(parsedPut.searchParams.get('X-Amz-SignedHeaders'), 'host');
  assert.match(parsedPut.searchParams.get('X-Amz-Date') ?? '', /^\d{8}T\d{6}Z$/);
  assert.match(parsedPut.searchParams.get('X-Amz-Signature') ?? '', /^[a-f0-9]{64}$/);
  assert.equal(
    parsedPut.searchParams.get('X-Amz-Signature'),
    computeExpectedPresignSignature({
      method: 'PUT',
      url: putUrl,
      secretAccessKey: 'test-secret-key',
      region: 'auto',
    }),
  );

  const getUrl = await storage.downloadUrl(key, 120);
  const parsedGet = new URL(getUrl);
  assert.equal(parsedGet.searchParams.get('X-Amz-Algorithm'), 'AWS4-HMAC-SHA256');
  assert.equal(parsedGet.searchParams.get('X-Amz-Expires'), '120');
  assert.equal(
    parsedGet.searchParams.get('X-Amz-Signature'),
    computeExpectedPresignSignature({
      method: 'GET',
      url: getUrl,
      secretAccessKey: 'test-secret-key',
      region: 'auto',
    }),
  );

  const publicStorage = new S3ThumbnailStorage({
    endpoint: 'https://acc123.r2.cloudflarestorage.com',
    region: 'auto',
    bucket: 'cv-assets',
    accessKeyId: 'test-access-key',
    secretAccessKey: 'test-secret-key',
    publicBaseUrl: 'https://pub.example.com/assets/',
  });
  assert.equal(
    await publicStorage.downloadUrl(key, 120),
    'https://pub.example.com/assets/cv-thumbnails/user%201/cv-1/thumbnail',
  );
});

test('S3ThumbnailStorage.exists, putObject, and remove execute signed fetch requests and handle responses', async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  let nextResponse = { ok: true, status: 200 };

  globalThis.fetch = async (url, init) => {
    requests.push({ url, init });
    return nextResponse;
  };

  try {
    const storage = new S3ThumbnailStorage({
      endpoint: 'https://acc123.r2.cloudflarestorage.com',
      region: 'auto',
      bucket: 'cv-assets',
      accessKeyId: 'test-access-key',
      secretAccessKey: 'test-secret-key',
    });
    const key = 'cv-template-thumbnails/6970e7f360ca813431fafbcb/thumbnail';

    // exists -> 200 true
    nextResponse = { ok: true, status: 200 };
    assert.equal(await storage.exists(key), true);
    assert.equal(requests.at(-1).init.method, 'HEAD');
    assert.equal(
      requests.at(-1).url,
      `https://acc123.r2.cloudflarestorage.com/cv-assets/${key}`,
    );
    assert.match(
      requests.at(-1).init.headers.Authorization,
      /^AWS4-HMAC-SHA256 Credential=test-access-key\/\d{8}\/auto\/s3\/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=[a-f0-9]{64}$/,
    );

    // exists -> 404 false
    nextResponse = { ok: false, status: 404 };
    assert.equal(await storage.exists(key), false);

    // exists -> 500 throws
    nextResponse = { ok: false, status: 500 };
    await assert.rejects(storage.exists(key), /500/);

    // putObject validation
    await assert.rejects(
      storage.putObject(key, 'text/plain', Buffer.from('abc')),
      BadRequestException,
    );
    await assert.rejects(
      storage.putObject(key, 'image/jpeg', Buffer.alloc(0)),
      BadRequestException,
    );

    // putObject success
    const payload = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
    const expectedHash = createHash('sha256').update(payload).digest('hex');
    nextResponse = { ok: true, status: 200 };
    await storage.putObject(key, 'image/jpeg', payload);

    const putReq = requests.at(-1);
    assert.equal(putReq.init.method, 'PUT');
    assert.equal(putReq.init.headers['Content-Type'], 'image/jpeg');
    assert.equal(putReq.init.headers['x-amz-content-sha256'], expectedHash);
    assert.match(
      putReq.init.headers.Authorization,
      /SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date/,
    );
    assert.deepEqual(Buffer.from(putReq.init.body), payload);

    // putObject failure
    nextResponse = { ok: false, status: 403 };
    await assert.rejects(
      storage.putObject(key, 'image/jpeg', payload),
      /403/,
    );

    // remove handles 200, 204, 404 and throws on 500
    nextResponse = { ok: true, status: 204 };
    await storage.remove(key);
    assert.equal(requests.at(-1).init.method, 'DELETE');

    nextResponse = { ok: true, status: 200 };
    await storage.remove(key);

    nextResponse = { ok: false, status: 404 };
    await storage.remove(key);

    nextResponse = { ok: false, status: 500 };
    await assert.rejects(storage.remove(key), /500/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
