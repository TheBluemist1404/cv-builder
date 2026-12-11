import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { ConflictException } = require('@nestjs/common');
const { Types } = require('mongoose');
const {
  hashPassword,
  verifyPassword,
  MultiUserAuthService,
} = require('../dist/auth.js');

const AUTH_SECRET = 'test-auth-secret-hs256-persistent-key';
const ADMIN_USER_ID = '000000000000000000000001';

function createInMemoryUserModel(options = {}) {
  const users = new Map();

  return {
    users,
    findOne(query) {
      return {
        exec: async () => users.get(query.email) ?? null,
      };
    },
    async create(doc) {
      if (options.forceDuplicateError) {
        const err = new Error('E11000 duplicate key error');
        err.code = 11000;
        throw err;
      }
      if (users.has(doc.email)) {
        const err = new Error('E11000 duplicate key error');
        err.code = 11000;
        throw err;
      }
      const record = {
        _id: new Types.ObjectId(),
        email: doc.email,
        name: doc.name,
        passwordHash: doc.passwordHash,
        isManager: Boolean(doc.isManager),
      };
      users.set(doc.email, record);
      return record;
    },
  };
}

function signCustomJwt(header, payload, secret) {
  const headerSeg = Buffer.from(JSON.stringify(header), 'utf8').toString('base64url');
  const payloadSeg = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signingInput = `${headerSeg}.${payloadSeg}`;
  const sig = createHmac('sha256', secret).update(signingInput).digest('base64url');
  return `${signingInput}.${sig}`;
}

test('hashPassword and verifyPassword support scrypt format and reject invalid inputs', async () => {
  const hashA = await hashPassword('CorrectHorseBatteryStaple!');
  const hashB = await hashPassword('CorrectHorseBatteryStaple!');

  assert.match(hashA, /^scrypt:[a-f0-9]+:[a-f0-9]+$/);
  assert.notEqual(hashA, hashB);

  assert.equal(await verifyPassword('CorrectHorseBatteryStaple!', hashA), true);
  assert.equal(await verifyPassword('wrong-password', hashA), false);

  for (const invalid of ['', 'scrypt:onlytwo', 'bcrypt:abc:def', 'scrypt:salt:not-hex', 'scrypt::abcd']) {
    assert.equal(await verifyPassword('CorrectHorseBatteryStaple!', invalid), false);
  }
});

test('MultiUserAuthService validates required authSecret', () => {
  const userModel = createInMemoryUserModel();
  assert.throws(
    () => new MultiUserAuthService({ userModel, authSecret: '   ' }),
    /AUTH_SECRET/,
  );
});

test('MultiUserAuthService register creates normalized non-manager user and rejects duplicates', async () => {
  const userModel = createInMemoryUserModel();
  const auth = new MultiUserAuthService({ userModel, authSecret: AUTH_SECRET });

  const session = await auth.register('  Alice@Example.COM ', 'StrongPass123', '  Alice Smith  ');
  assert.equal(typeof session.token, 'string');
  assert.equal(session.user.email, 'alice@example.com');
  assert.equal(session.user.name, 'Alice Smith');
  assert.equal(session.user.isManager, false);
  assert.equal(Types.ObjectId.isValid(session.user.id), true);

  const stored = userModel.users.get('alice@example.com');
  assert.ok(stored);
  assert.match(stored.passwordHash, /^scrypt:[a-f0-9]+:[a-f0-9]+$/);
  assert.equal(stored.isManager, false);

  await assert.rejects(
    () => auth.register('alice@example.com', 'AnotherPass123', 'Alice'),
    (err) => err instanceof ConflictException && err.message === 'An account with this email already exists.',
  );

  const raceModel = createInMemoryUserModel({ forceDuplicateError: true });
  const raceAuth = new MultiUserAuthService({ userModel: raceModel, authSecret: AUTH_SECRET });
  await assert.rejects(
    () => raceAuth.register('race@example.com', 'StrongPass123'),
    (err) => err instanceof ConflictException && err.message === 'An account with this email already exists.',
  );
});

test('HS256 JWT tokens persist across MultiUserAuthService instances sharing AUTH_SECRET', async () => {
  const userModel = createInMemoryUserModel();
  const serviceA = new MultiUserAuthService({ userModel, authSecret: AUTH_SECRET });
  const serviceB = new MultiUserAuthService({ userModel: createInMemoryUserModel(), authSecret: AUTH_SECRET });
  const serviceDifferentSecret = new MultiUserAuthService({
    userModel: createInMemoryUserModel(),
    authSecret: 'different-secret',
  });

  const { token, user } = await serviceA.register('bob@example.com', 'BobSecret123', 'Bob');
  const identity = await serviceB.authenticate(token);

  assert.ok(identity);
  assert.equal(identity.userId.toHexString(), user.id);
  assert.equal(identity.email, 'bob@example.com');
  assert.equal(identity.name, 'Bob');
  assert.equal(identity.isManager, false);

  assert.equal(await serviceDifferentSecret.authenticate(token), null);
});

test('authenticate rejects tampered signatures, malformed tokens, invalid sub, and expired JWTs', async () => {
  const auth = new MultiUserAuthService({
    userModel: createInMemoryUserModel(),
    authSecret: AUTH_SECRET,
  });

  const nowSec = Math.floor(Date.now() / 1000);
  const validToken = signCustomJwt(
    { alg: 'HS256', typ: 'JWT' },
    { sub: ADMIN_USER_ID, email: 'a@b.com', name: 'A', isManager: false, iat: nowSec, exp: nowSec + 300 },
    AUTH_SECRET,
  );
  assert.ok(await auth.authenticate(validToken));

  const [h, p, s] = validToken.split('.');
  const tamperedPayload = Buffer.from(
    JSON.stringify({ sub: ADMIN_USER_ID, email: 'a@b.com', name: 'A', isManager: true, iat: nowSec, exp: nowSec + 300 }),
    'utf8',
  ).toString('base64url');
  assert.equal(await auth.authenticate(`${h}.${tamperedPayload}.${s}`), null);
  assert.equal(await auth.authenticate(`${h}.${p}.${s.slice(0, -1)}x`), null);
  assert.equal(await auth.authenticate('not-a-jwt'), null);
  assert.equal(await auth.authenticate(`${h}.${p}`), null);

  const wrongAlgToken = signCustomJwt(
    { alg: 'none', typ: 'JWT' },
    { sub: ADMIN_USER_ID, iat: nowSec, exp: nowSec + 300 },
    AUTH_SECRET,
  );
  assert.equal(await auth.authenticate(wrongAlgToken), null);

  const invalidSubToken = signCustomJwt(
    { alg: 'HS256', typ: 'JWT' },
    { sub: 'not-an-objectid', iat: nowSec, exp: nowSec + 300 },
    AUTH_SECRET,
  );
  assert.equal(await auth.authenticate(invalidSubToken), null);

  const expiredToken = signCustomJwt(
    { alg: 'HS256', typ: 'JWT' },
    { sub: ADMIN_USER_ID, email: 'a@b.com', name: 'A', isManager: false, iat: nowSec - 600, exp: nowSec - 10 },
    AUTH_SECRET,
  );
  assert.equal(await auth.authenticate(expiredToken), null);
});

test('login authenticates registered users and optional personalAdmin fallback', async () => {
  const userModel = createInMemoryUserModel();
  const authWithAdmin = new MultiUserAuthService({
    userModel,
    authSecret: AUTH_SECRET,
    personalAdmin: {
      username: 'admin',
      email: 'Admin@Local.dev',
      password: 'AdminPassword123!',
      userId: ADMIN_USER_ID,
    },
  });

  await authWithAdmin.register('user@example.com', 'UserPass123!', 'Regular User');

  const userLogin = await authWithAdmin.login('  USER@example.com ', 'UserPass123!');
  assert.ok(userLogin);
  assert.equal(userLogin.user.email, 'user@example.com');
  assert.equal(userLogin.user.name, 'Regular User');
  assert.equal(userLogin.user.isManager, false);

  assert.equal(await authWithAdmin.login('user@example.com', 'WrongPass'), null);
  assert.equal(await authWithAdmin.login('nobody@example.com', 'UserPass123!'), null);

  const adminByUsername = await authWithAdmin.login('admin', 'AdminPassword123!');
  assert.ok(adminByUsername);
  assert.equal(adminByUsername.user.id, ADMIN_USER_ID);
  assert.equal(adminByUsername.user.email, 'Admin@Local.dev');
  assert.equal(adminByUsername.user.name, 'Admin');
  assert.equal(adminByUsername.user.isManager, true);

  const adminByEmail = await authWithAdmin.login('admin@local.dev', 'AdminPassword123!');
  assert.ok(adminByEmail);
  assert.equal(adminByEmail.user.id, ADMIN_USER_ID);
  assert.equal(adminByEmail.user.isManager, true);

  const adminIdentity = await authWithAdmin.authenticate(adminByUsername.token);
  assert.ok(adminIdentity);
  assert.equal(adminIdentity.userId.toHexString(), ADMIN_USER_ID);
  assert.equal(adminIdentity.isManager, true);

  assert.equal(await authWithAdmin.login('admin', 'wrong-admin-pass'), null);

  const authWithoutAdmin = new MultiUserAuthService({
    userModel,
    authSecret: AUTH_SECRET,
    personalAdmin: {
      username: 'admin',
      password: '',
      userId: ADMIN_USER_ID,
    },
  });
  assert.equal(await authWithoutAdmin.login('admin', 'AdminPassword123!'), null);
});
