ALTER TABLE "projects" ADD COLUMN "content" JSONB;

CREATE TABLE "login_rate_limits" (
  "key" TEXT NOT NULL PRIMARY KEY,
  "count" INTEGER NOT NULL,
  "expires_at" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "login_rate_limits_expires_at_idx" ON "login_rate_limits"("expires_at");
