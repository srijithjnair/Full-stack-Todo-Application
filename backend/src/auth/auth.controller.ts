import { Body, Controller, Get, Post, Req, Res, UseGuards } from '@nestjs/common';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { CsrfGuard } from './csrf.guard';
import { GoogleAuthGuard } from './google-auth.guard';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

const COOKIE_OPTS = {
  httpOnly: true, //only server
  secure: process.env.NODE_ENV === 'production', //process.env.NODE_ENV === 'production', //https
  sameSite: 'lax' as const, //'lax' allows cookies to be sent on top-level IdP redirects
  path: '/api/auth',//changed the path from refresh, but now all 4 ep can access
  maxAge: 7*24*60*60*1000,
};

const LEGACY_REFRESH_COOKIE_PATH = '/api/auth/refresh';

function setRefreshCookie(res: Response, refreshToken: string) {
  // Remove tokens issued before the cookie path was widened to /api/auth.
  res.clearCookie('refresh_token', { path: LEGACY_REFRESH_COOKIE_PATH });
  res.cookie('refresh_token', refreshToken, COOKIE_OPTS);
}

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Get('google')
  @UseGuards(GoogleAuthGuard)
  async googleAuth(){}                                                                                      

  @Get('google/callback')
  @UseGuards(GoogleAuthGuard)
  async googleAuthRedirect(@Req() req:Request, @Res() res: Response) {
    const user = req.user as { id: string };
    const frontendOrigin = process.env.FRONTEND_ORIGIN;

    //issue
    const { refreshToken } = await this.auth.generateTokens(user.id, 'google');

    //attach
    setRefreshCookie(res, refreshToken);

    //redirect
    return res.redirect(`${frontendOrigin}/auth/callback`);
  }

  @Post('register')
  async register(
    @Body() Dto: RegisterDto, 
    @Res({ passthrough: true }) res: Response
  ) {
    const {accessToken, refreshToken} = await this.auth.register(Dto.email,Dto.password);
    
    setRefreshCookie(res, refreshToken);
    return { accessToken };
  }

  @Post('login')
  async login(
    @Body() Dto: LoginDto, 
    @Res({ passthrough: true}) res: Response
  ) {
    const user = await this.auth.validateCredentials(Dto.email, Dto.password);
    const { accessToken, refreshToken } = await this.auth.generateTokens(user.id, 'local');
    setRefreshCookie(res, refreshToken);
    return { accessToken };
  }

  @UseGuards(CsrfGuard)
  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true}) res: Response) {
    const { accessToken, refreshToken } = await this.auth.rotateRefreshToken(req.cookies?.refresh_token);
    setRefreshCookie(res, refreshToken);
    return { accessToken };
  }

  @UseGuards(CsrfGuard)
  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true}) res: Response){
    await this.auth.revokeRefreshToken(req.cookies?.refresh_token);
    res.clearCookie('refresh_token', { path: COOKIE_OPTS.path });
    res.clearCookie('refresh_token', { path: LEGACY_REFRESH_COOKIE_PATH });
    return { ok: true};
  }
}