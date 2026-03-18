-- CreateTable
CREATE TABLE "price_snapshots" (
    "id" BIGSERIAL NOT NULL,
    "asset" TEXT NOT NULL,
    "mark_px" DECIMAL(65,30) NOT NULL,
    "open_interest" DECIMAL(65,30) NOT NULL,
    "funding" DECIMAL(65,30) NOT NULL,
    "volume_24h" DECIMAL(65,30) NOT NULL,
    "captured_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "price_snapshots_asset_captured_at_idx" ON "price_snapshots"("asset", "captured_at" DESC);
