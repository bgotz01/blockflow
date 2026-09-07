import { prisma } from "@/app/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
    const grouped = req.nextUrl.searchParams.get("grouped") === "true";

    const [cryptoRows, macroRows] = await Promise.all([
        prisma.dailyCandle.findMany({
            distinct: ["asset"],
            select: { asset: true },
            orderBy: { asset: "asc" },
        }),
        prisma.macroCandle.findMany({
            distinct: ["symbol"],
            select: { symbol: true },
            orderBy: { symbol: "asc" },
        }),
    ]);

    const crypto = cryptoRows.map((r) => r.asset).sort();
    const macro = macroRows.map((r) => r.symbol).sort();

    if (grouped) {
        return NextResponse.json({ crypto, macro });
    }

    // Default: flat list (preserves existing callers)
    return NextResponse.json([...crypto, ...macro].sort());
}
