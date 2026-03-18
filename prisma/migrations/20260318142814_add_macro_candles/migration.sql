-- CreateTable
CREATE TABLE "macro_candles" (
    "id" BIGSERIAL NOT NULL,
    "symbol" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "open" DECIMAL(65,30) NOT NULL,
    "high" DECIMAL(65,30) NOT NULL,
    "low" DECIMAL(65,30) NOT NULL,
    "close" DECIMAL(65,30) NOT NULL,
    "volume" DECIMAL(65,30) NOT NULL,

    CONSTRAINT "macro_candles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "macro_candles_symbol_date_idx" ON "macro_candles"("symbol", "date" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "macro_candles_symbol_date_key" ON "macro_candles"("symbol", "date");
