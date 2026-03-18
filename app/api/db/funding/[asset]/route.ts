import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";

export async function GET(
    _req: NextRequest,
    { params }: { params: Promise<{ asset: string }> }
) {
    const { asset } = await params;
    const rows = await prisma.fundingHistory.findMany({
        where: { asset: asset.toUpperCase() },
        orderBy: { time: "asc" },
        select: { time: true, fundingRate: true },
    });
    return NextResponse.json(rows.map((r) => ({
        time: r.time.toISOString(),
        fundingRate: r.fundingRate.toString(),
    })));
}
