import {
  CanActivate,
  ConflictException,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHmac, randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { Request } from 'express';
import { Model, Types } from 'mongoose';
import type { UserDocument } from './users/user.schema';

export interface Identity {
  userId: Types.ObjectId;
  isManager: boolean;
  email?: string;
  name?: string;
}

export interface AuthUserDto {
  id: string;
  email: string;
  name: string;
  isManager: boolean;
}

export interface AuthSessionResult {
  token: string;
  user: AuthUserDto;
}

export interface Authentication {
  authenticate(bearer: string): Promise<Identity | null>;
}

export interface PersonalAdminConfig {
  username: string;
  email?: string;
  password?: string;
  userId: string;
}

export interface MultiUserAuthOptions {
  userModel: Model<UserDocument>;
  authSecret: string;
  sessionTtlHours?: number;
  personalAdmin?: PersonalAdminConfig;
}

export const AUTHENTICATION = Symbol('Authentication');
export const BlockIfNotManager = (required: boolean) => SetMetadata('manager', required);
export const User = createParamDecorator((_data: unknown, ctx: ExecutionContext) =>
  ctx.switchToHttp().getRequest<Request & { user: Identity }>().user,
);

const derivePassword = promisify(scrypt);
const DEFAULT_SESSION_TTL_HOURS = 168;
const SCRYPT_PREFIX = 'scrypt';
const SCRYPT_SALT_BYTES = 16;
const SCRYPT_KEY_LENGTH = 64;
const DUPLICATE_EMAIL_MESSAGE = 'An account with this email already exists.';

interface JwtHeader {
  alg?: unknown;
  typ?: unknown;
}

interface JwtPayload {
  sub?: unknown;
  email?: unknown;
  name?: unknown;
  isManager?: unknown;
  iat?: unknown;
  exp?: unknown;
}

function formatScryptHash(saltHex: string, derivedKey: Buffer): string {
  return `${SCRYPT_PREFIX}:${saltHex}:${derivedKey.toString('hex')}`;
}

function hashPasswordSync(plain: string): string {
  const saltHex = randomBytes(SCRYPT_SALT_BYTES).toString('hex');
  const derived = scryptSync(plain, saltHex, SCRYPT_KEY_LENGTH);
  return formatScryptHash(saltHex, derived);
}

/** Hashes a plaintext password using scrypt with a random per-password salt. */
export async function hashPassword(plain: string): Promise<string> {
  const saltHex = randomBytes(SCRYPT_SALT_BYTES).toString('hex');
  const derived = (await derivePassword(plain, saltHex, SCRYPT_KEY_LENGTH)) as Buffer;
  return formatScryptHash(saltHex, derived);
}

/** Verifies a plaintext password against a stored `scrypt:<saltHex>:<keyHex>` hash. */
export async function verifyPassword(plain: string, stored: string): Promise<boolean> {
  if (typeof stored !== 'string') return false;
  const parts = stored.split(':');
  if (parts.length !== 3) return false;
  const [prefix, saltHex, keyHex] = parts;
  if (prefix !== SCRYPT_PREFIX || !saltHex || !keyHex || keyHex.length % 2 !== 0) return false;
  if (!/^[a-f0-9]+$/i.test(keyHex)) return false;

  const expected = Buffer.from(keyHex, 'hex');
  if (expected.length === 0) return false;

  const actual = (await derivePassword(plain, saltHex, expected.length)) as Buffer;
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function encodeBase64UrlJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

function signHs256(signingInput: string, secret: string): Buffer {
  return createHmac('sha256', secret).update(signingInput).digest();
}

function issueHs256Jwt(user: AuthUserDto, secret: string, ttlHours: number): string {
  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + Math.floor(ttlHours * 3600);
  const header = encodeBase64UrlJson({ alg: 'HS256', typ: 'JWT' });
  const payload = encodeBase64UrlJson({
    sub: user.id,
    email: user.email,
    name: user.name,
    isManager: user.isManager,
    iat,
    exp,
  });
  const signingInput = `${header}.${payload}`;
  const signature = signHs256(signingInput, secret).toString('base64url');
  return `${signingInput}.${signature}`;
}

function verifyHs256Jwt(token: string, secret: string): Identity | null {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3 || parts.some((part) => !part)) return null;

  const [headerSegment, payloadSegment, signatureSegment] = parts;
  const expectedSig = signHs256(`${headerSegment}.${payloadSegment}`, secret);
  const actualSig = Buffer.from(signatureSegment, 'base64url');
  if (actualSig.length !== expectedSig.length || !timingSafeEqual(actualSig, expectedSig)) {
    return null;
  }

  const header = decodeBase64UrlJson<JwtHeader>(headerSegment);
  if (!header || header.alg !== 'HS256') return null;

  const payload = decodeBase64UrlJson<JwtPayload>(payloadSegment);
  if (!payload || typeof payload.sub !== 'string' || !Types.ObjectId.isValid(payload.sub)) {
    return null;
  }
  if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) return null;
  if (payload.exp <= Math.floor(Date.now() / 1000)) return null;

  return {
    userId: new Types.ObjectId(payload.sub),
    isManager: Boolean(payload.isManager),
    email: typeof payload.email === 'string' ? payload.email : undefined,
    name: typeof payload.name === 'string' ? payload.name : undefined,
  };
}

function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: unknown }).code === 11000;
}

/** Multi-user authentication service backed by MongoDB users and stateless HS256 JWTs. */
export class MultiUserAuthService implements Authentication {
  private readonly userModel: Model<UserDocument>;
  private readonly authSecret: string;
  private readonly sessionTtlHours: number;
  private readonly personalAdmin?: PersonalAdminConfig;
  private readonly personalAdminHash: string | null;

  constructor(options: MultiUserAuthOptions) {
    if (!options.authSecret?.trim()) {
      throw new Error('Set AUTH_SECRET in api/.env');
    }

    const ttlHours = options.sessionTtlHours ?? DEFAULT_SESSION_TTL_HOURS;
    if (!Number.isFinite(ttlHours) || ttlHours <= 0) {
      throw new Error('SESSION_TTL_HOURS must be a positive number');
    }

    this.userModel = options.userModel;
    this.authSecret = options.authSecret;
    this.sessionTtlHours = ttlHours;
    this.personalAdmin = options.personalAdmin;

    const adminPassword = options.personalAdmin?.password;
    if (adminPassword?.trim()) {
      if (!Types.ObjectId.isValid(options.personalAdmin!.userId)) {
        throw new Error('PERSONAL_USER_ID must be a valid MongoDB ObjectId');
      }
      this.personalAdminHash = hashPasswordSync(adminPassword);
    } else {
      this.personalAdminHash = null;
    }
  }

  /** Registers a new non-manager user account and issues an HS256 JWT session. */
  async register(email: string, password: string, name?: string): Promise<AuthSessionResult> {
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedName = (name ?? '').trim();

    const existing = await this.userModel.findOne({ email: normalizedEmail }).exec();
    if (existing) {
      throw new ConflictException(DUPLICATE_EMAIL_MESSAGE);
    }

    const passwordHash = await hashPassword(password);
    let created: UserDocument;
    try {
      created = await this.userModel.create({
        email: normalizedEmail,
        name: normalizedName,
        passwordHash,
        isManager: false,
      });
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        throw new ConflictException(DUPLICATE_EMAIL_MESSAGE);
      }
      throw err;
    }

    return this.buildSession({
      id: created._id.toHexString(),
      email: created.email,
      name: created.name ?? '',
      isManager: Boolean(created.isManager),
    });
  }

  /** Authenticates a registered user by email or optional configured personal admin credentials. */
  async login(identifier: string, password: string): Promise<AuthSessionResult | null> {
    const clean = identifier.trim();
    if (!clean || !password) return null;

    const doc = await this.userModel.findOne({ email: clean.toLowerCase() }).exec();
    if (doc && (await verifyPassword(password, doc.passwordHash))) {
      return this.buildSession({
        id: doc._id.toHexString(),
        email: doc.email,
        name: doc.name ?? '',
        isManager: Boolean(doc.isManager),
      });
    }

    if (
      this.personalAdmin &&
      this.personalAdminHash &&
      this.matchesPersonalAdmin(clean) &&
      (await verifyPassword(password, this.personalAdminHash))
    ) {
      return this.buildSession({
        id: this.personalAdmin.userId,
        email: this.personalAdmin.email || this.personalAdmin.username,
        name: 'Admin',
        isManager: true,
      });
    }

    return null;
  }

  /** Validates an HS256 JWT bearer token and returns the decoded request identity. */
  async authenticate(bearer: string): Promise<Identity | null> {
    return verifyHs256Jwt(bearer, this.authSecret);
  }

  private matchesPersonalAdmin(identifier: string): boolean {
    if (!this.personalAdmin) return false;
    if (identifier === this.personalAdmin.username) return true;
    return Boolean(
      this.personalAdmin.email &&
        identifier.toLowerCase() === this.personalAdmin.email.toLowerCase(),
    );
  }

  private buildSession(user: AuthUserDto): AuthSessionResult {
    return {
      token: issueHs256Jwt(user, this.authSecret, this.sessionTtlHours),
      user,
    };
  }
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(AUTHENTICATION) private readonly auth: Authentication,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const request = ctx.switchToHttp().getRequest<Request & { user: Identity }>();
    const bearer = /^Bearer (\S+)$/i.exec(request.headers.authorization ?? '')?.[1];
    const user = bearer && (await this.auth.authenticate(bearer));
    if (!user) throw new UnauthorizedException();
    if (this.reflector.get<boolean>('manager', ctx.getHandler()) && !user.isManager) {
      throw new ForbiddenException();
    }
    request.user = user;
    return true;
  }
}
