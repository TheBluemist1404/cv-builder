import { CanActivate, createParamDecorator, ExecutionContext, Inject, Injectable, SetMetadata } from '@nestjs/common';
import { Types } from 'mongoose';
import type { Request } from 'express';

export interface Identity { userId: Types.ObjectId; isManager: boolean }
export const PERSONAL_IDENTITY = Symbol('PersonalIdentity');
export const BlockIfNotManager = (required: boolean) => SetMetadata('manager', required);
export const User = createParamDecorator((_data: unknown, ctx: ExecutionContext) =>
  ctx.switchToHttp().getRequest<Request & { user: Identity }>().user);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(@Inject(PERSONAL_IDENTITY) private readonly identity: Identity) {}
  canActivate(ctx: ExecutionContext) {
    const request = ctx.switchToHttp().getRequest<Request & { user: Identity }>();
    request.user = this.identity;
    return true;
  }
}
