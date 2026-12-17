-- CreateTable
CREATE TABLE "wallet_position_daily" (
    "id" BIGSERIAL NOT NULL,
    "address" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "coin" TEXT NOT NULL,
    "size" DECIMAL(65,30) NOT NULL,
    "mark_px" DECIMAL(65,30) NOT NULL,
    "notional" DECIMAL(65,30) NOT NULL,

    CONSTRAINT "wallet_position_daily_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "wallet_position_daily_date_address_idx" ON "wallet_position_daily"("date", "address");

-- CreateIndex
CREATE UNIQUE INDEX "wallet_position_daily_address_date_coin_key" ON "wallet_position_daily"("address", "date", "coin");
