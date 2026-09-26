import { prisma } from "@/app/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ asset: string }> }
) {
    try {
        const { asset } = await params;
        const since = req.nextUrl.searchParams.get("since");

        const rows = await prisma.movingAverage.findMany({
            where: {
                asset,
                ...(since ? { date: { gte: new Date(since) } } : {}),
            },
            orderBy: { date: "asc" },
            select: { date: true, ma50: true, ma200: true, ma500: true, div50: true, div200: true, div500: true, slope50: true, slope200: true, slope500: true, streak50: true, streak200: true, streak500: true, pctDiv50: true, pctDiv200: true, pctDiv500: true, pctSlope50: true, pctSlope200: true, pctSlope500: true, pctStreak50: true, pctStreak200: true, pctStreak500: true, vol50: true, vol200: true, vol500: true, pctVol50: true, pctVol200: true, pctVol500: true, pctVol50_5y: true, pctVol200_5y: true, pctVol500_5y: true, zScore50: true, zScore200: true, zScore500: true, pctZScore50: true, pctZScore200: true, pctZScore500: true },
        });

        return NextResponse.json(rows);
    } catch (e) {
        console.error("[mas route]", e);
        return NextResponse.json({ error: String(e) }, { status: 500 });
    }
}
