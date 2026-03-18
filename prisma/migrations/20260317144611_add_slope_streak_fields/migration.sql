-- AlterTable
ALTER TABLE "moving_averages" ADD COLUMN     "slope_200" DECIMAL(65,30),
ADD COLUMN     "slope_50" DECIMAL(65,30),
ADD COLUMN     "slope_500" DECIMAL(65,30),
ADD COLUMN     "streak_200" INTEGER,
ADD COLUMN     "streak_50" INTEGER,
ADD COLUMN     "streak_500" INTEGER;
