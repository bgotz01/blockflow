import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";

type Row = { date: string; rate: number; hours: number };

/**
 * Hourly funding collapsed into UTC days: `rate` is the sum of that day's
 * hourly rates, `hours` how many were actually recorded (24 for a full day).
 */
export async function GET(
    _req: NextRequest,
    { params }: { params: Promise<{ asset: string }> }
) {
    const { asset } = await params;

    const rows = await prisma.$queryRaw<Row[]>`
        SELECT date_trunc('day', time)::date::text AS date,
               SUM(funding_rate)::float8            AS rate,
               COUNT(*)::int                        AS hours
        FROM funding_history
        WHERE asset = ${asset.toUpperCase()}
        GROUP BY 1
        ORDER BY 1 ASC
    `;

    return NextResponse.json(rows);
}
