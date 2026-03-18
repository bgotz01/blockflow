import { PrismaClient } from "@prisma/client";
import { readFileSync, readdirSync } from "fs";
import { join } from "path";

const prisma = new PrismaClient();

// Map CSV filename (e.g. BTC.csv) to the asset name used in the DB
// Add entries here if the CSV name differs from the HL ticker
const TICKER_MAP: Record<string, string> = {
    XRP: "XRP", // XRP may not be in top 10 but we still import it
};

function parseCSV(content: string) {
    const lines = content.trim().split("\n");
    const headers = lines[0].split(",");
    return lines.slice(1).map((line) => {
        const values = line.split(",");
        return Object.fromEntries(headers.map((h, i) => [h.trim(), values[i]?.trim()]));
    });
}

async function importFile(filePath: string, asset: string) {
    const content = readFileSync(filePath, "utf-8");
    const rows = parseCSV(content);
    let upserted = 0;

    for (const row of rows) {
        if (!row.Date || !row.Open) continue;

        await prisma.dailyCandle.upsert({
            where: { asset_openTime: { asset, openTime: new Date(row.Date) } },
            update: {
                // Only update CMC fields if the row came from CSV — don't overwrite HL OHLC
                cmcVolume: row.Volume ? parseFloat(row.Volume) : undefined,
                marketCap: row.MarketCap ? parseFloat(row.MarketCap) : undefined,
            },
            create: {
                asset,
                openTime: new Date(row.Date),
                open: parseFloat(row.Open),
                high: parseFloat(row.High),
                low: parseFloat(row.Low),
                close: parseFloat(row.Close),
                volume: parseFloat(row.Volume ?? "0"),
                trades: 0, // not available from CMC
                cmcVolume: row.Volume ? parseFloat(row.Volume) : null,
                marketCap: row.MarketCap ? parseFloat(row.MarketCap) : null,
            },
        });
        upserted++;
    }

    return upserted;
}

async function main() {
    const dataDir = join(process.cwd(), "data");
    const files = readdirSync(dataDir).filter((f) => f.endsWith(".csv"));

    for (const file of files) {
        const ticker = file.replace(".csv", "").toUpperCase();
        const asset = TICKER_MAP[ticker] ?? ticker;
        const filePath = join(dataDir, file);

        console.log(`Importing ${file} → asset: ${asset}`);
        const count = await importFile(filePath, asset);
        console.log(`  ✓ ${count} rows upserted`);
    }

    await prisma.$disconnect();
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});
