-- CreateTable
CREATE TABLE "wallet_equity_daily" (
    "id" BIGSERIAL NOT NULL,
    "address" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "account_value" DECIMAL(65,30) NOT NULL,
    "cum_pnl" DECIMAL(65,30) NOT NULL,

    CONSTRAINT "wallet_equity_daily_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "wallet_equity_daily_date_idx" ON "wallet_equity_daily"("date");

-- CreateIndex
CREATE UNIQUE INDEX "wallet_equity_daily_address_date_key" ON "wallet_equity_daily"("address", "date");
