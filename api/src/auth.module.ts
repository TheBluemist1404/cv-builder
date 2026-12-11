import { Body, Controller, Get, Global, HttpCode, Inject, Module, Post, UnauthorizedException, UseGuards } from '@nestjs/common';
import { IsString, Length } from 'class-validator';
import { AUTHENTICATION, AuthGuard, Identity, PersonalPasswordAuth, User } from './auth';

class SignInBody {
  @IsString()
  @Length(1, 128)
  username!: string;

  @IsString()
  @Length(1, 1024)
  password!: string;
}

@Controller('session')
class SessionController {
  constructor(@Inject(AUTHENTICATION) private readonly auth: PersonalPasswordAuth) {}

  @Post()
  @HttpCode(200)
  async signIn(@Body() credentials: SignInBody) {
    const token = await this.auth.signIn(credentials.username.trim(), credentials.password);
    if (!token) throw new UnauthorizedException();
    return { token };
  }

  @Get()
  @UseGuards(AuthGuard)
  session(@User() user: Identity) { return { userId: user.userId.toHexString(), isManager: user.isManager }; }
}

@Global()
@Module({
  controllers: [SessionController],
  providers: [AuthGuard, {
    provide: AUTHENTICATION,
    useFactory: () => new PersonalPasswordAuth(
      process.env.PERSONAL_USERNAME?.trim() || 'admin',
      process.env.PERSONAL_PASSWORD || '',
      process.env.AUTH_SECRET || '',
      process.env.PERSONAL_USER_ID || '000000000000000000000001',
    ),
  }],
  exports: [AuthGuard, AUTHENTICATION],
})
export class AuthModule {}
