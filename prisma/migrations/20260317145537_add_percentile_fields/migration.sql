-- AlterTable
ALTER TABLE "moving_averages" ADD COLUMN     "pct_div_200" DECIMAL(65,30),
ADD COLUMN     "pct_div_50" DECIMAL(65,30),
ADD COLUMN     "pct_div_500" DECIMAL(65,30),
ADD COLUMN     "pct_slope_200" DECIMAL(65,30),
ADD COLUMN     "pct_slope_50" DECIMAL(65,30),
ADD COLUMN     "pct_slope_500" DECIMAL(65,30),
ADD COLUMN     "pct_streak_200" DECIMAL(65,30),
ADD COLUMN     "pct_streak_50" DECIMAL(65,30),
ADD COLUMN     "pct_streak_500" DECIMAL(65,30);
