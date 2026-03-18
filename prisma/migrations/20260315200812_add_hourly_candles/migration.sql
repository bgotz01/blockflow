-- CreateTable
CREATE TABLE "hourly_candles" (
    "id" BIGSERIAL NOT NULL,
    "asset" TEXT NOT NULL,
    "open_time" TIMESTAMP(3) NOT NULL,
    "open" DECIMAL(65,30) NOT NULL,
    "high" DECIMAL(65,30) NOT NULL,
    "low" DECIMAL(65,30) NOT NULL,
    "close" DECIMAL(65,30) NOT NULL,
    "volume" DECIMAL(65,30) NOT NULL,
    "trades" INTEGER NOT NULL,

    CONSTRAINT "hourly_candles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "hourly_candles_asset_open_time_idx" ON "hourly_candles"("asset", "open_time" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "hourly_candles_asset_open_time_key" ON "hourly_candles"("asset", "open_time");
