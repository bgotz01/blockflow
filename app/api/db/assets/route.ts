import { prisma } from "@/app/lib/prisma";
import { NextResponse } from "next/server";

export async function GET() {
    const rows = await prisma.dailyCandle.findMany({
        distinct: ["asset"],
        select: { asset: true },
        orderBy: { asset: "asc" },
    });
    return NextResponse.json(rows.map((r) => r.asset));
}
