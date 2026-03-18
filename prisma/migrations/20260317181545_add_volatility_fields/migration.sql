-- AlterTable
ALTER TABLE "moving_averages" ADD COLUMN     "pct_vol_200" DECIMAL(65,30),
ADD COLUMN     "pct_vol_50" DECIMAL(65,30),
ADD COLUMN     "pct_vol_500" DECIMAL(65,30),
ADD COLUMN     "vol_200" DECIMAL(65,30),
ADD COLUMN     "vol_50" DECIMAL(65,30),
ADD COLUMN     "vol_500" DECIMAL(65,30);
