-- AlterTable
ALTER TABLE "moving_averages" ADD COLUMN     "pct_z_score_200" DECIMAL(65,30),
ADD COLUMN     "pct_z_score_50" DECIMAL(65,30),
ADD COLUMN     "pct_z_score_500" DECIMAL(65,30);
