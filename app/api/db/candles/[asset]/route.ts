import { prisma } from "@/app/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ asset: string }> }
) {
    const { asset } = await params;
    const { searchParams } = req.nextUrl;
    const since = searchParams.get("since");
    const limit = Math.min(parseInt(searchParams.get("limit") ?? "5000"), 10000);

    const rows = await prisma.hourlyCandle.findMany({
        where: {
            asset: asset.toUpperCase(),
            ...(since ? { openTime: { gte: new Date(since) } } : {}),
        },
        orderBy: { openTime: "desc" },
        take: limit,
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

    return NextResponse.json(rows.reverse());
}
