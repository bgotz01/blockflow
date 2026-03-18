-- CreateTable
CREATE TABLE "funding_history" (
    "id" BIGSERIAL NOT NULL,
    "asset" TEXT NOT NULL,
    "funding_rate" DECIMAL(65,30) NOT NULL,
    "premium" DECIMAL(65,30) NOT NULL,
    "time" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "funding_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "funding_history_asset_time_idx" ON "funding_history"("asset", "time" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "funding_history_asset_time_key" ON "funding_history"("asset", "time");
