
-- Add the new column as nullable temporarily.
ALTER TABLE "RefreshToken"
ADD COLUMN "authMethod" TEXT;

-- Existing refresh-token rows cannot be reliably classified as
-- local or Google sessions because authMethod was not stored before.
-- Invalidate them so clients must authenticate again.
DELETE FROM "RefreshToken";

-- From this point onward every refresh-token row must have
-- an authentication method.
ALTER TABLE "RefreshToken"
ALTER COLUMN "authMethod" SET NOT NULL;
