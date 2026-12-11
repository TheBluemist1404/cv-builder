import { CanActivate, createParamDecorator, ExecutionContext, ForbiddenException, Inject, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHmac, randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Types } from 'mongoose';
import type { Request } from 'express';

export interface Identity { userId: Types.ObjectId; isManager: boolean }
export interface Authentication { authenticate(bearer: string): Promise<Identity | null> }
export const AUTHENTICATION = Symbol('Authentication');
export const BlockIfNotManager = (required: boolean) => SetMetadata('manager', required);
export const User = createParamDecorator((_data: unknown, ctx: ExecutionContext) =>
  ctx.switchToHttp().getRequest<Request & { user: Identity }>().user);

const derivePassword = promisify(scrypt);
const SESSION_DURATION_MS = 12 * 60 * 60 * 1000;

export class PersonalPasswordAuth implements Authentication {
  private readonly salt = randomBytes(16);
  private readonly sessionKey = randomBytes(32);
  private readonly passwordHash: Buffer;
  private readonly userId: Types.ObjectId;

  constructor(private readonly username: string, password: string, private readonly secret: string, id: string) {
    if (!password.trim()) throw new Error('Set PERSONAL_PASSWORD in api/.env');
    if (!secret.trim()) throw new Error('Set AUTH_SECRET in api/.env');
    this.passwordHash = scryptSync(this.pepper(password), this.salt, 64);
    this.userId = new Types.ObjectId(id);
  }

  async signIn(username: string, password: string): Promise<string | null> {
    const given = await derivePassword(this.pepper(password), this.salt, 64) as Buffer;
    if (!timingSafeEqual(this.passwordHash, given) || username !== this.username) return null;

    const payload = [Date.now() + SESSION_DURATION_MS, randomBytes(16).toString('hex')].join('.');
    return payload + '.' + this.signSession(payload).toString('base64url');
  }

  async authenticate(bearer: string): Promise<Identity | null> {
    const session = /^(\d{13}\.[a-f0-9]{32})\.([A-Za-z0-9_-]{43})$/.exec(bearer);
    if (!session) return null;

    const [, payload, signature] = session;
    if (!timingSafeEqual(this.signSession(payload), Buffer.from(signature, 'base64url'))) return null;
    if (Number(payload.split('.')[0]) <= Date.now()) return null;
    return { userId: this.userId, isManager: true };
  }

  private pepper(password: string): Buffer {
    return createHmac('sha256', this.secret).update(password).digest();
  }

  private signSession(payload: string): Buffer {
    return createHmac('sha256', this.sessionKey).update(payload).digest();
  }
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(@Inject(AUTHENTICATION) private readonly auth: Authentication, private readonly reflector: Reflector) {}
  async canActivate(ctx: ExecutionContext) {
    const request = ctx.switchToHttp().getRequest<Request & { user: Identity }>();
    const bearer = /^Bearer (\S+)$/i.exec(request.headers.authorization ?? '')?.[1];
    const user = bearer && await this.auth.authenticate(bearer);
    if (!user) throw new UnauthorizedException();
    if (this.reflector.get<boolean>('manager', ctx.getHandler()) && !user.isManager) throw new ForbiddenException();
    request.user = user;
    return true;
  }
}
