-- AlterTable
ALTER TABLE "daily_candles" ADD COLUMN     "cmc_volume" DECIMAL(65,30),
ADD COLUMN     "market_cap" DECIMAL(65,30);
