import { PrismaClient } from "@prisma/client";
import { readFileSync } from "fs";
import { join } from "path";

const prisma = new PrismaClient();

// Add more symbols here as you download them (filename → symbol stored in DB)
const MACRO_SYMBOLS = ["NDX", "SPX", "DXY", "VIX", "TNX"];

function parseCSV(content: string) {
    const lines = content.trim().split("\n");
    const headers = lines[0].split(",");
    return lines.slice(1).map((line) => {
        const values = line.split(",");
        return Object.fromEntries(headers.map((h, i) => [h.trim(), values[i]?.trim()]));
    });
}

async function importFile(filePath: string, symbol: string) {
    const content = readFileSync(filePath, "utf-8");
    const rows = parseCSV(content);
    let upserted = 0;

    for (const row of rows) {
        if (!row.Date || !row.Open) continue;

        const date = new Date(row.Date);
        await prisma.macroCandle.upsert({
            where: { symbol_date: { symbol, date } },
            update: {
                open: parseFloat(row.Open),
                high: parseFloat(row.High),
                low: parseFloat(row.Low),
                close: parseFloat(row.Close),
                volume: parseFloat(row.Volume ?? "0"),
            },
            create: {
                symbol,
                date,
                open: parseFloat(row.Open),
                high: parseFloat(row.High),
                low: parseFloat(row.Low),
                close: parseFloat(row.Close),
                volume: parseFloat(row.Volume ?? "0"),
            },
        });
        upserted++;
    }

    return upserted;
}

async function main() {
    const dataDir = join(process.cwd(), "data");

    for (const symbol of MACRO_SYMBOLS) {
        const filePath = join(dataDir, `${symbol}.csv`);
        try {
            console.log(`Importing ${symbol}.csv ...`);
            const count = await importFile(filePath, symbol);
            console.log(`  ✓ ${count} rows upserted`);
        } catch (e: any) {
            if (e.code === "ENOENT") {
                console.log(`  — skipping ${symbol}.csv (not found)`);
            } else {
                throw e;
            }
        }
    }

    await prisma.$disconnect();
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});
