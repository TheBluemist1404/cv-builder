import { Global, Module } from '@nestjs/common';
import { Types } from 'mongoose';
import { AuthGuard, Identity, PERSONAL_IDENTITY } from './auth';

@Global()
@Module({
  providers: [
    AuthGuard,
    {
      provide: PERSONAL_IDENTITY,
      useFactory: (): Identity => ({
        userId: new Types.ObjectId(process.env.PERSONAL_USER_ID?.trim() || '000000000000000000000001'),
        isManager: true,
      }),
    },
  ],
  exports: [AuthGuard, PERSONAL_IDENTITY],
})
export class AuthModule {}
