import { prisma } from "@/app/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ asset: string }> }
) {
    const { asset } = await params;
    const { searchParams } = req.nextUrl;
    const limit = Math.min(parseInt(searchParams.get("limit") ?? "500"), 2000);
    const since = searchParams.get("since"); // ISO date string

    const rows = await prisma.priceSnapshot.findMany({
        where: {
            asset: asset.toUpperCase(),
            ...(since ? { capturedAt: { gte: new Date(since) } } : {}),
        },
        orderBy: { capturedAt: "asc" },
        take: limit,
        select: {
            markPx: true,
            openInterest: true,
            funding: true,
            volume24h: true,
            capturedAt: true,
        },
    });

    return NextResponse.json(rows);
}
