import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as crypto from 'crypto';
// bcrypt does not provide TypeScript declarations in this project.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const bcrypt = require('bcrypt');
import { Prisma } from '@prisma/client';
import { DatabaseService } from '../database/database.service';

const REFRESH_TTL = 7 * 24 * 60 * 60 * 1000;

type DbClient = Prisma.TransactionClient | DatabaseService;

@Injectable()
export class AuthService {
  constructor( private readonly db: DatabaseService, private readonly jwt: JwtService) {}

  //local auth
  async register(email: string, password: string) {
    const passwordHash = await bcrypt.hash(password, 10);

    const user = await this.db.user.create({
      data: {
        email,
        password: passwordHash,
      },
    });

    return this.generateTokens(user.id, 'local');
  }

  async validateCredentials(email: string, password: string) {
    const user = await this.db.user.findUnique({
      where: { email },
    });

    // Local-password authentication is not available for SSO-only users.
    const passwordHash = user?.password;

    if (
      !user ||
      !passwordHash ||
      !(await bcrypt.compare(password, passwordHash))
    ) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return user;
  }

  //token gen
  async generateTokens(
    userId: string,
    authMethod: string = 'local',
    existingSessionId?: string,
    client: DbClient = this.db,
  ) {
    const sessionId = existingSessionId ?? crypto.randomUUID();

    const accessToken = this.jwt.sign({
      sub: userId,
      amr: [authMethod],
      sid: sessionId,
    });

    const { raw } = await this.issueRefreshRow(
      client,
      userId,
      sessionId,
      authMethod,
    );

    return {
      accessToken,
      refreshToken: raw,
    };
  }

  private async issueRefreshRow(
    client: DbClient,
    userId: string,
    sessionId: string,
    authMethod: string,
  ): Promise<{ id: string; raw: string }> {
    const raw = crypto.randomBytes(64).toString('hex');

    const tokenHash = crypto
      .createHash('sha256')
      .update(raw)
      .digest('hex');

    const row = await client.refreshToken.create({
      data: {
        tokenHash,
        userId,
        sessionId,
        authMethod,
        expiresAt: new Date(Date.now() + REFRESH_TTL),
        createdAt: new Date(),
      },
    });

    return {
      id: row.id,
      raw,
    };
  }

  //sso acc-linking
  async validateAndLinkSSOUser( email: string, provider: string, providerAccountId: string) {
    return this.db.$transaction(async (tx) => {
      /*
       * First check whether this exact external identity is already linked.
       *
       * Example:
       *                                                                                                                                                                              5bf
       *   google + 123456789
       *         ↓
       *      User A
       */
      const existingLink = await tx.linkedAccount.findUnique({
        where: {
          provider_providerAccountId: {
            provider,
            providerAccountId,
          },
        },
        include: {
          user: true,
        },
      });

      if (existingLink) {
        return existingLink.user;
      }

      /*
       * If the user already exists with the same email, link the
       * external identity to that existing application user.
       *
       * For Google, this assumes Google has asserted the email as
       * verified before this method is called.
       *
       * If no user exists, create an SSO-only user with password = null.
       */
      const user = await tx.user.upsert({
        where: {
          email,
        },
        update: {},
        create: {
          email,
        },
      });

      /*
       * Create the provider identity mapping.
       *
       * The database unique constraint on
       * (provider, providerAccountId) guarantees that one external
       * identity can belong to only one application user.
       */
      await tx.linkedAccount.create({
        data: {
          userId: user.id,
          provider,
          providerAccountId,
        },
      });

      return user;
    });
  }

  //rotate reftok
  async rotateRefreshToken(rawRefresh?: string) {
    if (!rawRefresh) {
      throw new UnauthorizedException('No refresh token provided');
    }

    const tokenHash = crypto
      .createHash('sha256')
      .update(rawRefresh)
      .digest('hex');

    /*
     * This lookup identifies the refresh-token row.
     *
     * The actual security decision is made by the atomic update
     * inside the transaction below.
     */
    const record = await this.db.refreshToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.expiresAt <= new Date()) {
      throw new UnauthorizedException();
    }

    const result = await this.db.$transaction(async (tx) => {
      const now = new Date();

      /*
       * Atomically consume the refresh token.
       *
       * Only the request that changes revokedAt from NULL to a timestamp
       * is allowed to continue.
       */
      const consumed = await tx.refreshToken.updateMany({
        where: {
          id: record.id,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          revokedAt: now,
        },
      });

      if (consumed.count !== 1) {
        /*
         * The token was already consumed/revoked.
         *
         * Do not throw here because throwing would roll back this
         * transaction, including any revocations performed here.
         *
         * Instead, return a marker and revoke the session after the
         * transaction commits.
         */
        return {
          reuseDetected: true as const,
          sessionId: record.sessionId,
        };
      }

      const user = await tx.user.findUnique({
        where: {
          id: record.userId,
        },
      });

      if (!user) {
        throw new UnauthorizedException();
      }

      /*
       * Your current schema does not persist authMethod on RefreshToken.
       *
       * Therefore we preserve the current behavior of deriving it from
       * the user's linked SSO account, falling back to local.
       *
       * A future Session/authMethod field would be a cleaner permanent
       * source of truth when a user can have both local + SSO logins.
       */
      // const linkedAccount = await tx.linkedAccount.findFirst({
      //   where: {
      //     userId: user.id,
      //   },
      //   select: {
      //     provider: true,
      //   },
      // });

      const authMethod = record.authMethod;

      const accessToken = this.jwt.sign({
        sub: user.id,
        amr: [authMethod],
        sid: record.sessionId,
      });

      /*
       * Create the successor INSIDE the same transaction.
       */
      const successor = await this.issueRefreshRow(
        tx,
        user.id,
        record.sessionId,
        record.authMethod,
      );

      /*
       * Link:
       *
       * old refresh token
       *        ↓
       *   replacedBy
       *        ↓
       * successor.id
       */
      await tx.refreshToken.update({
        where: {
          id: record.id,
        },
        data: {
          replacedBy: successor.id,
        },
      });

      return {
        reuseDetected: false as const,
        accessToken,
        refreshToken: successor.raw,
      };
    });

    /*
     * Reuse detection happens after the transaction has completed.
     * Therefore this revocation is NOT rolled back by the exception.
     */
    if (result.reuseDetected) {
      await this.db.refreshToken.updateMany({
        where: {
          sessionId: result.sessionId,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });

      throw new UnauthorizedException('Token reuse detected');
    }

    return {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    };
  }

  //logout
  async revokeRefreshToken(rawRefresh: string | undefined) {
    if (!rawRefresh) {
      return;
    }

    const tokenHash = crypto
      .createHash('sha256')
      .update(rawRefresh)
      .digest('hex');

    const record = await this.db.refreshToken.findUnique({
      where: {
        tokenHash,
      },
    });

    if (!record) {
      throw new UnauthorizedException('Refresh token not found');
    }

    if (record.expiresAt <= new Date()){
      throw new UnauthorizedException('Refresh Token expired');
    }

    /*
     * Revoke the entire refresh-token chain for this login session.
     */
    await this.db.refreshToken.updateMany({
      where: {
        sessionId: record.sessionId,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }
}

