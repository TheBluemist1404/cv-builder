import {
  Body,
  Controller,
  Get,
  Global,
  HttpCode,
  Inject,
  Module,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { getModelToken, MongooseModule } from '@nestjs/mongoose';
import { IsEmail, IsOptional, IsString, Length } from 'class-validator';
import type { Model } from 'mongoose';
import {
  AUTHENTICATION,
  AuthGuard,
  AuthSessionResult,
  Identity,
  MultiUserAuthService,
  User,
} from './auth';
import { UserCollectionName, UserDocument, UserSchema } from './users/user.schema';

class RegisterBody {
  @IsEmail()
  email!: string;

  @IsString()
  @Length(8, 128)
  password!: string;

  @IsOptional()
  @IsString()
  @Length(0, 120)
  name?: string;
}

class LoginBody {
  @IsOptional()
  @IsString()
  identifier?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  username?: string;

  @IsString()
  @Length(1, 1024)
  password!: string;
}

async function performLogin(auth: MultiUserAuthService, body: LoginBody): Promise<AuthSessionResult> {
  const identifier = (body.identifier ?? body.email ?? body.username ?? '').trim();
  const session = await auth.login(identifier, body.password);
  if (!session) throw new UnauthorizedException();
  return session;
}

function formatSessionIdentity(user: Identity) {
  return {
    userId: user.userId.toHexString(),
    email: user.email,
    name: user.name,
    isManager: user.isManager,
  };
}

@Controller('auth')
class AuthController {
  constructor(@Inject(MultiUserAuthService) private readonly auth: MultiUserAuthService) {}

  @Post('register')
  @HttpCode(201)
  register(@Body() body: RegisterBody) {
    return this.auth.register(body.email, body.password, body.name);
  }

  @Post('login')
  @HttpCode(200)
  login(@Body() body: LoginBody) {
    return performLogin(this.auth, body);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@User() user: Identity) {
    return formatSessionIdentity(user);
  }
}

@Controller('session')
class SessionController {
  constructor(@Inject(MultiUserAuthService) private readonly auth: MultiUserAuthService) {}

  @Post()
  @HttpCode(200)
  signIn(@Body() body: LoginBody) {
    return performLogin(this.auth, body);
  }

  @Get()
  @UseGuards(AuthGuard)
  session(@User() user: Identity) {
    return formatSessionIdentity(user);
  }
}

@Global()
@Module({
  imports: [MongooseModule.forFeature([{ name: UserCollectionName, schema: UserSchema }])],
  controllers: [AuthController, SessionController],
  providers: [
    AuthGuard,
    {
      provide: MultiUserAuthService,
      inject: [getModelToken(UserCollectionName)],
      useFactory: (userModel: Model<UserDocument>) => {
        const rawTtl = process.env.SESSION_TTL_HOURS?.trim();
        return new MultiUserAuthService({
          userModel,
          authSecret: process.env.AUTH_SECRET || '',
          sessionTtlHours: rawTtl ? Number(rawTtl) : undefined,
          personalAdmin: {
            username: process.env.PERSONAL_USERNAME?.trim() || 'admin',
            email: process.env.PERSONAL_EMAIL?.trim() || undefined,
            password: process.env.PERSONAL_PASSWORD || undefined,
            userId: process.env.PERSONAL_USER_ID?.trim() || '000000000000000000000001',
          },
        });
      },
    },
    { provide: AUTHENTICATION, useExisting: MultiUserAuthService },
  ],
  exports: [AuthGuard, AUTHENTICATION, MultiUserAuthService],
})
export class AuthModule {}
