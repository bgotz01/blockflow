import { prisma } from "@/app/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ asset: string }> }
) {
    const { asset } = await params;
    const { searchParams } = req.nextUrl;
    const since = searchParams.get("since");

    const rows = await prisma.dailyCandle.findMany({
        where: {
            asset: asset.toUpperCase() === asset ? asset : asset,
            ...(since ? { openTime: { gte: new Date(since) } } : {}),
        },
        orderBy: { openTime: "asc" },
        select: {
            openTime: true,
            open: true,
            high: true,
            low: true,
            close: true,
            volume: true,
            trades: true,
        },
    });

    return NextResponse.json(rows);
}
