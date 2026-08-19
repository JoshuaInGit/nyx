import { Body, Controller, Post, Get, Request, UseGuards, Response } from '@nestjs/common';
import { AuthService } from './auth.service'
import { JwtAuthGuard } from './jwt-auth.guard';
import { Public } from './public.decorator';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';


@UseGuards(JwtAuthGuard)
@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) {}

    //----------
    @Public()
    @Post('register')
    async register(@Body() body: RegisterDto) {
        return this.authService.register(
            body.username,
            body.password
        )
    }
    //----------
    //----------
   @Public()
@Post('login')
async login(
  @Body() body: LoginDto,
  @Response({ passthrough: true }) res: any,
) {
  const result = await this.authService.login(
    body.username,
    body.password,
  );

  res.cookie('refreshToken', result.refreshToken, {
    httpOnly: true,
    secure: false, // true when deployed with HTTPS
    sameSite: 'lax',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });

  return {
    accessToken: result.accessToken,
    displayNameComplete: result.displayNameComplete,
  };
}
    @Public()
@Post('refresh')
async refresh(@Request() req: any) {
  return this.authService.refresh(
    req.cookies.refreshToken,
  );
}
    @UseGuards(JwtAuthGuard)
    @Get('me')
    getMe(@Request() req: any) {
            return this.authService.getCurrentUser(req.user.userId);    
        }
        @Public()
@Post('logout')
async logout(
  @Request() req: any,
  @Response({ passthrough: true }) res: any,
) {
  const refreshToken = req.cookies.refreshToken;

  if (refreshToken) {
    await this.authService.logout(refreshToken);
  }

  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure: false,
    sameSite: 'lax',
  });

  return {
    message: 'Logged out successfully',
  };
}
}
