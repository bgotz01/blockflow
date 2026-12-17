-- CreateTable
CREATE TABLE "wallet_leaderboard" (
    "id" BIGSERIAL NOT NULL,
    "snapshot_date" DATE NOT NULL,
    "address" TEXT NOT NULL,
    "display_name" TEXT,
    "account_value" DECIMAL(65,30) NOT NULL,
    "day_pnl" DECIMAL(65,30) NOT NULL,
    "day_roi" DECIMAL(65,30) NOT NULL,
    "day_vlm" DECIMAL(65,30) NOT NULL,
    "week_pnl" DECIMAL(65,30) NOT NULL,
    "week_roi" DECIMAL(65,30) NOT NULL,
    "week_vlm" DECIMAL(65,30) NOT NULL,
    "month_pnl" DECIMAL(65,30) NOT NULL,
    "month_roi" DECIMAL(65,30) NOT NULL,
    "month_vlm" DECIMAL(65,30) NOT NULL,
    "all_time_pnl" DECIMAL(65,30) NOT NULL,
    "all_time_roi" DECIMAL(65,30) NOT NULL,
    "all_time_vlm" DECIMAL(65,30) NOT NULL,

    CONSTRAINT "wallet_leaderboard_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "wallet_leaderboard_snapshot_date_week_pnl_idx" ON "wallet_leaderboard"("snapshot_date", "week_pnl" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "wallet_leaderboard_snapshot_date_address_key" ON "wallet_leaderboard"("snapshot_date", "address");
