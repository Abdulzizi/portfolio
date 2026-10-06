CREATE TABLE "media_assets" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "alt_text" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "media_assets_created_at_idx" ON "media_assets"("created_at");
