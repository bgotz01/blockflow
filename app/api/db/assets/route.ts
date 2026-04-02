import { prisma } from "@/app/lib/prisma";
import { NextResponse } from "next/server";

export async function GET() {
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
    const assets = [
        ...cryptoRows.map((r) => r.asset),
        ...macroRows.map((r) => r.symbol),
    ].sort();
    return NextResponse.json(assets);
}
