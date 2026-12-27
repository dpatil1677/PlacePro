-- Raised on password change; JWTs carrying an older value are rejected.
ALTER TABLE "User" ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0;
