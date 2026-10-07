import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import * as crypto from 'crypto';
import type { Request, Response } from 'express';

interface OAuthRequest extends Request {
  oauthState?: string;
}

type OAuthResponse = Response;

const OAUTH_STATE_COOKIE = 'oauth_state';

const OAUTH_STATE_COOKIE_OPTS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/api/auth',
  maxAge: 10 * 60 * 1000, // 10 minutes
};

@Injectable()
export class GoogleAuthGuard extends AuthGuard('google') {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<OAuthRequest>();
    const response = context.switchToHttp().getResponse<OAuthResponse>();

    /*
     * There are two requests in the OAuth flow:
     *
     * 1. /auth/google
     *    Start a new OAuth transaction.
     *
     * 2. /auth/google/callback
     *    Verify the state returned by Google.
     */

    const isCallback = request.path.endsWith('/google/callback');

    if (!isCallback) {
      /*
       * Generate an unpredictable value that binds this OAuth
       * transaction to the browser that started it.
       */
      const state = crypto.randomBytes(32).toString('base64url');

      /*
       * Store the state in a short-lived HttpOnly cookie.
       *
       * The browser cannot read this cookie through JavaScript.
       */
      response.cookie(
        OAUTH_STATE_COOKIE,
        state,
        OAUTH_STATE_COOKIE_OPTS,
      );

      /*
       * Tell Passport to send this exact state value to Google.
       */
      request.oauthState = state;

      return super.canActivate(context) as Promise<boolean>;
    }

    /*
     * OAuth callback:
     *
     * Google should return:
     *
     *   ?code=...&state=<same-value-we-created>
     */

    const returnedState = request.query.state;

    const storedState = request.cookies?.[OAUTH_STATE_COOKIE];

    if (
      typeof returnedState !== 'string' ||
      typeof storedState !== 'string'
    ) {
      throw new ForbiddenException('Invalid OAuth state');
    }

    /*
     * Compare the two values using a timing-safe comparison.
     */
    const returnedBuffer = Buffer.from(returnedState);
    const storedBuffer = Buffer.from(storedState);

    if (
      returnedBuffer.length !== storedBuffer.length ||
      !crypto.timingSafeEqual(returnedBuffer, storedBuffer)
    ) {
      throw new ForbiddenException('Invalid OAuth state');
    }

    /*
     * State has now been consumed successfully.
     *
     * Delete it so the same OAuth transaction cannot be reused.
     */
    response.clearCookie(OAUTH_STATE_COOKIE, {
      path: '/api/auth',
    });

    return super.canActivate(context) as Promise<boolean>;
  }

  getAuthenticateOptions(
    context: ExecutionContext,
  ): Record<string, unknown> {
    const request = context.switchToHttp().getRequest<OAuthRequest>();

    /*
     * On the initial /auth/google request, send our generated
     * state value to Passport.
     */
    if (request.oauthState) {
      return {
        state: request.oauthState,
      };
    }

    /*
     * On the callback, Passport only needs to process the
     * authorization response. Our guard has already verified
     * the state against the cookie.
     */
    return {};
  }
}
