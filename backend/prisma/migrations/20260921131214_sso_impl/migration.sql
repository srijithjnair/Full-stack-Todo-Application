-- AlterTable
ALTER TABLE "RefreshToken" ALTER COLUMN "sessionId" SET DEFAULT gen_random_uuid()::text;
