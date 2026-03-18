-- CreateTable
CREATE TABLE "moving_averages" (
    "id" BIGSERIAL NOT NULL,
    "asset" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "ma_50" DECIMAL(65,30),
    "ma_200" DECIMAL(65,30),
    "ma_500" DECIMAL(65,30),

    CONSTRAINT "moving_averages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "moving_averages_asset_date_idx" ON "moving_averages"("asset", "date" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "moving_averages_asset_date_key" ON "moving_averages"("asset", "date");
