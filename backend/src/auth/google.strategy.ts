import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { AuthService } from './auth.service';

// passport-google-oauth20 does not include TypeScript declarations.
const { Strategy } = require('passport-google-oauth20');

interface GoogleProfile {
  id: string;
  emails?: Array<{
    value: string;
    verified?: boolean;
  }>;
}

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(private readonly authService: AuthService) {
    super({
      clientID: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      callbackURL: process.env.GOOGLE_CALLBACK_URL!,
      scope: ['email', 'profile'],
    });
  }

  async validate( accessToken: string,  refreshToken: string, profile: GoogleProfile) {
    const emailObj = profile.emails?.[0];

    if (!emailObj?.value) {
      throw new UnauthorizedException(
        'No email returned from Google account',
      );
    }

    if (emailObj.verified === false) {
      throw new UnauthorizedException(
        'Google email address is not verified',
      );
    }

    return this.authService.validateAndLinkSSOUser(
      emailObj.value,
      'google',
      profile.id,
    );
  }
}